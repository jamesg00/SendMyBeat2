"""Editing an upload job's title, description and tags while it renders."""
import asyncio
import os
import sys
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

os.environ.setdefault('MONGO_URL', 'mongodb://mock-mongo:27017/testdb')
os.environ.setdefault('JWT_SECRET_KEY', 'test-secret-key')
os.environ.setdefault('JWT_ALGORITHM', 'HS256')
os.environ.setdefault('JWT_EXPIRATION_MINUTES', '60')
os.environ.setdefault('STRIPE_SECRET_KEY', 'sk_test_mock')
os.environ.setdefault('STRIPE_PRICE_ID', 'price_mock')

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

with patch('motor.motor_asyncio.AsyncIOMotorClient'):
    import server

from fastapi import HTTPException

USER = {'id': 'u1'}


def job_doc(**overrides):
    job = {
        'id': 'j1',
        'user_id': 'u1',
        'type': 'youtube_upload',
        'status': 'processing',
        'stage': 'ffmpeg_render',
        'payload': {
            'title': 'Old title',
            'description': 'Old description',
            'tags_id': 'run-old',
            'tags': ['old'],
            'privacy_status': 'public',
        },
    }
    job.update(overrides)
    return job


def jobs_db(job, *, matched=1, after=None, tags_doc=None):
    db = MagicMock()
    db.upload_jobs.find_one = AsyncMock(side_effect=[job, after if after is not None else job])
    db.upload_jobs.update_one = AsyncMock(return_value=SimpleNamespace(matched_count=matched, modified_count=matched))
    db.tag_generations.find_one = AsyncMock(return_value=tags_doc)
    return db


async def patch_details(db, body, job_id='j1'):
    with patch.object(server, 'db', db):
        return await server.update_youtube_upload_job_details(
            job_id, server.UploadJobDetailsUpdate(**body), current_user=USER
        )


@pytest.mark.asyncio
async def test_details_are_saved_in_one_guarded_write():
    after = job_doc()
    after['payload'] = {**after['payload'], 'title': 'New title', 'description': 'New description',
                        'tags_id': 'run-new', 'tags': ['drake type beat', 'trap']}
    db = jobs_db(job_doc(), after=after, tags_doc={'id': 'run-new', 'tags': ['drake type beat', 'trap', ' ', 'x' * 40]})

    res = await patch_details(db, {'title': '  New title ', 'description': 'New description', 'tags_id': 'run-new'})

    db.upload_jobs.update_one.assert_awaited_once()
    query, update = db.upload_jobs.update_one.await_args.args
    assert query['id'] == 'j1' and query['user_id'] == 'u1' and query['type'] == 'youtube_upload'
    assert query['status'] == {'$in': ['queued', 'processing']}
    assert query['stage'] == {'$nin': ['youtube_upload', 'cleanup']}
    fields = update['$set']
    assert fields['payload.title'] == 'New title'
    assert fields['payload.description'] == 'New description'
    assert fields['payload.tags_id'] == 'run-new'
    assert fields['payload.tags'] == ['drake type beat', 'trap']  # cleaned like the upload route does
    assert 'details_updated_at' in fields
    assert db.tag_generations.find_one.await_args.args[0] == {'id': 'run-new', 'user_id': 'u1'}
    assert res['job']['id'] == 'j1'
    assert res['details']['title'] == 'New title'
    assert 'payload' not in res['job']


@pytest.mark.asyncio
async def test_a_field_left_out_is_kept():
    db = jobs_db(job_doc())
    await patch_details(db, {'title': 'Only the title'})
    fields = db.upload_jobs.update_one.await_args.args[1]['$set']
    assert fields['payload.title'] == 'Only the title'
    assert 'payload.description' not in fields and 'payload.tags' not in fields


@pytest.mark.asyncio
async def test_an_empty_tags_id_clears_the_tags():
    db = jobs_db(job_doc())
    await patch_details(db, {'tags_id': ''})
    fields = db.upload_jobs.update_one.await_args.args[1]['$set']
    assert fields['payload.tags_id'] == '' and fields['payload.tags'] == []
    db.tag_generations.find_one.assert_not_awaited()


@pytest.mark.asyncio
@pytest.mark.parametrize('body', [{'title': '   '}, {'title': 'x' * 101}, {'description': '  '}])
async def test_bad_details_are_refused(body):
    db = jobs_db(job_doc())
    with pytest.raises(HTTPException) as err:
        await patch_details(db, body)
    assert err.value.status_code == 400
    db.upload_jobs.update_one.assert_not_awaited()


@pytest.mark.asyncio
async def test_a_free_uploader_job_may_have_an_empty_description():
    job = job_doc()
    job['payload'] = {**job['payload'], 'free_uploader': True}
    db = jobs_db(job)
    await patch_details(db, {'description': ''})
    assert db.upload_jobs.update_one.await_args.args[1]['$set']['payload.description'] == ''


@pytest.mark.asyncio
async def test_someone_elses_tag_run_is_not_found():
    db = jobs_db(job_doc(), tags_doc=None)
    with pytest.raises(HTTPException) as err:
        await patch_details(db, {'tags_id': 'not-mine'})
    assert err.value.status_code == 404
    db.upload_jobs.update_one.assert_not_awaited()


@pytest.mark.asyncio
async def test_other_peoples_jobs_are_not_found():
    db = jobs_db(None)
    with pytest.raises(HTTPException) as err:
        await patch_details(db, {'title': 'Mine now'})
    assert err.value.status_code == 404
    assert db.upload_jobs.find_one.await_args_list[0].args[0] == {'id': 'j1', 'user_id': 'u1', 'type': 'youtube_upload'}


@pytest.mark.asyncio
@pytest.mark.parametrize('overrides', [
    {'stage': 'youtube_upload'},
    {'stage': 'cleanup'},
    {'status': 'succeeded'},
    {'status': 'failed'},
    {'cancel_requested': True},
])
async def test_details_are_locked_once_the_video_goes_to_youtube(overrides):
    db = jobs_db(job_doc(**overrides))
    with pytest.raises(HTTPException) as err:
        await patch_details(db, {'title': 'Too late'})
    assert err.value.status_code == 409
    db.upload_jobs.update_one.assert_not_awaited()


@pytest.mark.asyncio
async def test_losing_the_race_with_the_worker_is_a_409():
    db = jobs_db(job_doc(), matched=0)
    with pytest.raises(HTTPException) as err:
        await patch_details(db, {'title': 'Just missed it'})
    assert err.value.status_code == 409
    assert "already going to YouTube" in str(err.value.detail)


# ---- the worker uses the latest details --------------------------------------------------------


@pytest.mark.asyncio
async def test_latest_details_only_take_the_editable_fields():
    db = MagicMock()
    db.upload_jobs.find_one = AsyncMock(return_value={'payload': {
        'title': 'Edited', 'description': 'Edited description', 'tags_id': 'run-2', 'tags': ['new'],
        'privacy_status': 'private', 'audio_file_id': 'swapped',
    }})
    payload = {'title': 'Old', 'description': 'Old', 'tags_id': 'run-1', 'tags': ['old'],
               'privacy_status': 'public', 'audio_file_id': 'a1'}
    with patch.object(server, 'db', db):
        merged = await server._latest_upload_job_details('j1', payload)
    assert merged['title'] == 'Edited' and merged['description'] == 'Edited description'
    assert merged['tags_id'] == 'run-2' and merged['tags'] == ['new']
    assert merged['privacy_status'] == 'public' and merged['audio_file_id'] == 'a1'


@pytest.mark.asyncio
async def test_latest_details_fall_back_when_the_job_cant_be_read():
    db = MagicMock()
    db.upload_jobs.find_one = AsyncMock(side_effect=RuntimeError('mongo down'))
    payload = {'title': 'Old'}
    with patch.object(server, 'db', db):
        assert await server._latest_upload_job_details('j1', payload) == payload


@pytest.mark.asyncio
async def test_the_upload_reads_the_details_after_the_stage_flips():
    events = []

    async def update_job(job_id, **kwargs):
        stage = (kwargs.get('extra_updates') or {}).get('stage')
        if stage:
            events.append(('stage', stage))

    async def latest(job_id, payload):
        events.append(('read', None))
        return {**payload, 'title': 'Edited title', 'description': 'Edited description', 'tags': ['edited'], 'tags_id': 'run-2'}

    async def heartbeat(job_id):
        await asyncio.sleep(3600)

    uploads = MagicMock()
    uploads.find_one = AsyncMock(side_effect=lambda query, projection=None: {'id': query['id'], 'file_type': query['file_type']})
    db = MagicMock()
    db.uploads = uploads
    job = {'id': 'j1', 'user_id': 'u1', 'payload': {'title': 'Old title', 'description': 'Old', 'tags': ['old'],
                                                   'tags_id': 'run-1', 'audio_file_id': 'a', 'image_file_id': 'i'}}
    build_body = MagicMock(return_value={'snippet': {}, 'status': {}})
    record, extras = AsyncMock(), AsyncMock(return_value={})
    quota = server.youtube_quota_service
    with patch.object(server, 'db', db), \
         patch.object(server, 'ensure_has_upload_credit', AsyncMock()), \
         patch.object(server, 'consume_upload_credit', AsyncMock()), \
         patch.object(server, '_assert_job_not_cancel_requested', AsyncMock()), \
         patch.object(server, '_update_upload_job', update_job), \
         patch.object(server, '_latest_upload_job_details', latest), \
         patch.object(server, 'refresh_youtube_token', AsyncMock(return_value=MagicMock())), \
         patch.object(quota, 'try_use_upload', AsyncMock(return_value=True)), \
         patch.object(quota, 'release_upload', AsyncMock()), \
         patch.object(server, '_job_heartbeat_loop', heartbeat), \
         patch.object(server, '_get_render_slots', lambda: asyncio.Semaphore(1)), \
         patch.object(server, '_render_youtube_video', AsyncMock(return_value=server.Path('/nonexistent/out.mp4'))), \
         patch.object(server, 'build', MagicMock()), \
         patch.object(server, 'MediaFileUpload', MagicMock()), \
         patch.object(server.publish_extras_service, 'build_upload_body', build_body), \
         patch.object(server, '_youtube_resumable_upload', AsyncMock(return_value={'id': 'vid1'})), \
         patch.object(server, '_record_upload_outcome', record), \
         patch.object(server, '_run_publish_extras', extras):
        result = await server._execute_youtube_upload_job(job)

    assert result['video_id'] == 'vid1'
    assert events.index(('stage', 'youtube_upload')) < events.index(('read', None))
    body_payload = build_body.call_args.args[0]
    assert body_payload['title'] == 'Edited title'
    assert body_payload['description'] == 'Edited description'
    assert body_payload['tags'] == ['edited']
    assert record.await_args.kwargs['payload']['tags_id'] == 'run-2'
    assert extras.await_args.kwargs['payload']['tags_id'] == 'run-2'

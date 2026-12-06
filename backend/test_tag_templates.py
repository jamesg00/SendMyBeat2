"""Ready-made tag sets (templates) for Upload Studio."""
import os
import sys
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

from services import tag_mix

USER = {'id': 'u1'}


def test_every_artist_and_style_has_a_template_with_the_year_filled_in():
    templates = tag_mix.tag_templates(2027)
    assert len(templates) == 171
    slugs = [t['slug'] for t in templates]
    assert len(set(slugs)) == len(slugs)
    for t in templates:
        assert t['tags'] and t['kind'] in ('artist', 'style')
        assert not any('{year}' in tag for tag in t['tags'])
        assert len(set(t['tags'])) == len(t['tags'])
    drake = tag_mix.tag_template('drake', 2027)
    assert drake['name'] == 'Drake' and drake['researched'] is True
    assert drake['tags'][0] == 'drake type beat'
    assert 'drake type beat 2027' in drake['tags']


def test_researched_sets_come_first():
    flags = [t['researched'] for t in tag_mix.tag_templates(2026)]
    assert flags[0] is True
    assert flags == sorted(flags, reverse=True)


def test_unknown_template_is_none():
    assert tag_mix.tag_template('not-an-artist') is None
    assert tag_mix.tag_template('') is None


def templates_db(existing=None):
    db = MagicMock()
    cursor = MagicMock()
    cursor.sort.return_value = cursor
    cursor.limit.return_value = cursor
    cursor.to_list = AsyncMock(return_value=existing or [])
    db.tag_generations.find.return_value = cursor
    db.tag_generations.insert_one = AsyncMock()
    return db


@pytest.mark.asyncio
async def test_using_a_template_saves_a_tag_run_marked_with_its_slug():
    db = templates_db()
    with patch.object(server, 'db', db), patch.object(server, '_rescore_tags', AsyncMock(return_value=[])):
        run = await server.use_tag_template('drake', current_user=USER)
    db.tag_generations.insert_one.assert_awaited_once()
    saved = db.tag_generations.insert_one.await_args.args[0]
    assert saved['user_id'] == 'u1'
    assert saved['template_slug'] == 'drake'
    assert saved['query'] == 'drake type beat'
    assert saved['tags'] == tag_mix.tag_template('drake')['tags']
    assert run.template_slug == 'drake' and run.id == saved['id']


@pytest.mark.asyncio
async def test_picking_the_same_template_again_reuses_the_copy():
    tags = tag_mix.tag_template('future')['tags']
    existing = [{'id': 'run-1', 'user_id': 'u1', 'query': 'future type beat', 'tags': tags,
                 'template_slug': 'future', 'created_at': '2026-12-01T00:00:00+00:00'}]
    db = templates_db(existing)
    with patch.object(server, 'db', db):
        run = await server.use_tag_template('future', current_user=USER)
    db.tag_generations.insert_one.assert_not_awaited()
    assert run.id == 'run-1'


@pytest.mark.asyncio
async def test_an_edited_copy_is_left_alone_and_a_fresh_one_is_made():
    existing = [{'id': 'run-1', 'user_id': 'u1', 'query': 'future type beat', 'tags': ['my own tag'],
                 'template_slug': 'future', 'created_at': '2026-12-01T00:00:00+00:00'}]
    db = templates_db(existing)
    with patch.object(server, 'db', db), patch.object(server, '_rescore_tags', AsyncMock(return_value=[])):
        run = await server.use_tag_template('future', current_user=USER)
    db.tag_generations.insert_one.assert_awaited_once()
    assert run.id != 'run-1'


@pytest.mark.asyncio
async def test_unknown_template_is_a_404():
    with patch.object(server, 'db', templates_db()):
        with pytest.raises(HTTPException) as err:
            await server.use_tag_template('nobody', current_user=USER)
    assert err.value.status_code == 404


@pytest.mark.asyncio
async def test_template_list_endpoint():
    res = await server.get_tag_templates(current_user=USER)
    assert res['year'] == tag_mix.current_year()
    assert len(res['templates']) == 171

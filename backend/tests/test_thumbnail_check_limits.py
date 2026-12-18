"""Thumbnail checks run beside other jobs and have a roomier per-user limit."""
import asyncio
import os
import sys
import unittest
from unittest.mock import AsyncMock, patch

os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("JWT_SECRET_KEY", "test_secret_key_123456")
os.environ.setdefault("JWT_ALGORITHM", "HS256")
os.environ.setdefault("JWT_EXPIRATION_MINUTES", "60")
os.environ.setdefault("STRIPE_SECRET_KEY", "sk_test_123")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test_client_id")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test_client_secret")
os.environ.setdefault("DB_NAME", "test_db")

sys.path.append(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from fastapi import HTTPException  # noqa: E402


def _matches(doc: dict, query: dict) -> bool:
    for key, cond in query.items():
        value = doc.get(key)
        if isinstance(cond, dict):
            if "$in" in cond and value not in cond["$in"]:
                return False
            if "$nin" in cond and value in cond["$nin"]:
                return False
        elif value != cond:
            return False
    return True


class _FakeJobs:
    def __init__(self, docs):
        self.docs = docs

    async def count_documents(self, query):
        return sum(1 for doc in self.docs if _matches(doc, query))


class _FakeDb:
    def __init__(self, docs):
        self.upload_jobs = _FakeJobs(docs)


class ThumbnailCheckGuardTests(unittest.TestCase):
    def setUp(self):
        from backend import server

        self.server = server
        self.user = {"id": "u1"}

    def _guard(self, docs, job_type, pro=False):
        server = self.server
        with patch.object(server, "db", _FakeDb(docs)), \
                patch.object(server, "_get_ops_controls", AsyncMock(return_value={})), \
                patch.object(server, "_get_queue_load", AsyncMock(return_value={"queued": 0, "processing": 0})), \
                patch.object(server, "get_user_subscription_status", AsyncMock(return_value={"pro_access": pro})):
            return asyncio.run(server._guard_heavy_feature(current_user=self.user, feature_key=job_type, job_type=job_type))

    def test_check_runs_while_an_upload_is_running(self):
        docs = [{"user_id": "u1", "type": "youtube_upload", "status": "processing"}]
        self._guard(docs, "thumbnail_check")  # no error

    def test_check_runs_while_several_jobs_are_running(self):
        docs = [{"user_id": "u1", "type": t, "status": "queued"} for t in ("youtube_upload", "tag_generation", "beat_analysis", "tag_join")]
        self._guard(docs, "thumbnail_check")

    def test_second_check_waits_for_the_first(self):
        docs = [{"user_id": "u1", "type": "thumbnail_check", "status": "processing"}]
        with self.assertRaises(HTTPException) as ctx:
            self._guard(docs, "thumbnail_check")
        self.assertEqual(ctx.exception.status_code, 429)
        self.assertEqual(ctx.exception.detail["code"], "check_already_running")

    def test_finished_check_does_not_block(self):
        docs = [{"user_id": "u1", "type": "thumbnail_check", "status": "succeeded"}]
        self._guard(docs, "thumbnail_check")

    def test_another_users_check_does_not_block(self):
        docs = [{"user_id": "u2", "type": "thumbnail_check", "status": "processing"}]
        self._guard(docs, "thumbnail_check")

    def test_running_check_does_not_block_an_upload(self):
        docs = [{"user_id": "u1", "type": "thumbnail_check", "status": "processing"}]
        self._guard(docs, "youtube_upload")

    def test_one_job_rule_still_holds_for_other_jobs(self):
        docs = [{"user_id": "u1", "type": "youtube_upload", "status": "processing"}]
        with self.assertRaises(HTTPException) as ctx:
            self._guard(docs, "tag_generation")
        self.assertEqual(ctx.exception.detail["code"], "needs_pro")
        self._guard(docs, "tag_generation", pro=True)

    def test_limit_allows_a_busy_session(self):
        server = self.server
        key = "thumbnail_check:test-busy"
        server._action_rate_limit_buckets.pop(key, None)
        self.assertGreaterEqual(server.THUMBNAIL_CHECK_LIMIT_PER_10_MIN, 20)
        for _ in range(server.THUMBNAIL_CHECK_LIMIT_PER_10_MIN):
            server._enforce_action_rate_limit(key, limit=server.THUMBNAIL_CHECK_LIMIT_PER_10_MIN, window_seconds=600, detail_message="x")
        with self.assertRaises(HTTPException):
            server._enforce_action_rate_limit(key, limit=server.THUMBNAIL_CHECK_LIMIT_PER_10_MIN, window_seconds=600, detail_message="x")
        server._action_rate_limit_buckets.pop(key, None)


if __name__ == "__main__":
    unittest.main()

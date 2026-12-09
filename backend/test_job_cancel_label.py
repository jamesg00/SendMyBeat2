"""Who cancelled an upload job decides its error code (read straight from server.py, no app import)."""
import ast
from pathlib import Path
from typing import Optional

_SRC = Path(__file__).with_name("server.py").read_text()


def _load(name):
    tree = ast.parse(_SRC)
    node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == name)
    scope = {"Optional": Optional}
    exec(compile(ast.Module(body=[node], type_ignores=[]), "server.py", "exec"), scope)
    return scope[name]


def test_user_cancel_is_labelled_user():
    code = _load("_job_cancel_error_code")
    assert code("user") == "USER_CANCELLED"
    assert code(" User ") == "USER_CANCELLED"


def test_admin_or_unknown_cancel_is_labelled_admin():
    code = _load("_job_cancel_error_code")
    assert code("admin") == "ADMIN_CANCELLED"
    assert code(None) == "ADMIN_CANCELLED"
    assert code("") == "ADMIN_CANCELLED"


def test_cancel_paths_record_who_asked():
    assert _SRC.count('"cancel_requested_by": "user"') == 2
    assert _SRC.count('"cancel_requested_by": "admin"') == 2

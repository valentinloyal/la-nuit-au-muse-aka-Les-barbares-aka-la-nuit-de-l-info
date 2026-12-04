from unittest.mock import Mock, sentinel


def test_get_supabase_creates_and_reuses_client(monkeypatch, request):
    monkeypatch.setenv("PYTHON_DOTENV_DISABLED", "1")
    monkeypatch.setenv("SUPABASE_URL", "https://museum.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "test-key")

    import database

    database.get_supabase.cache_clear()
    request.addfinalizer(database.get_supabase.cache_clear)
    create_client = Mock(return_value=sentinel.supabase_client)
    monkeypatch.setattr(database, "create_client", create_client)

    assert database.get_supabase() is sentinel.supabase_client
    assert database.get_supabase() is sentinel.supabase_client
    create_client.assert_called_once()
    url, key, options = create_client.call_args.args
    assert (url, key) == ("https://museum.example", "test-key")
    assert options.auto_refresh_token is False
    assert options.persist_session is False

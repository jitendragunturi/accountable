def test_the_backend_answers(api):
    assert api.get("/health") == {"status": "ok"}

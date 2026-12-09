import pytest
from django.core.cache import cache


@pytest.fixture(autouse=True)
def isolate_test_cache():
    cache.clear()

    yield

    cache.clear()


@pytest.fixture(autouse=True)
def isolate_driver_mode(settings):
    # Legacy API tests must not depend on a developer's local .env.
    # Driver account tests explicitly enable this setting.
    settings.GOTRU_DRIVER_ACCOUNTS = False

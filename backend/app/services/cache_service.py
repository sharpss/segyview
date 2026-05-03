from cachetools import LRUCache

slice_cache: LRUCache[str, list[list[float]]] = LRUCache(maxsize=128)


def get_slice_cache(key: str):
    return slice_cache.get(key)


def set_slice_cache(key: str, value: list[list[float]]) -> None:
    slice_cache[key] = value

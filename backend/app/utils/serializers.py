from collections.abc import Mapping, Sequence

from bson import ObjectId


def _serialize_value(value: object) -> object:
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, Mapping):
        return serialize_mongo_document(value)
    if isinstance(value, Sequence) and not isinstance(value, (str, bytes, bytearray)):
        return [_serialize_value(item) for item in value]
    return value


def serialize_mongo_document(document: Mapping[str, object]) -> dict[str, object]:
    serialized: dict[str, object] = {}
    for key, value in document.items():
        if key == "_id":
            serialized["id"] = str(value)
            continue
        serialized[key] = _serialize_value(value)
    return serialized


def serialize_mongo_documents(documents: list[Mapping[str, object]]) -> list[dict[str, object]]:
    return [serialize_mongo_document(document) for document in documents]


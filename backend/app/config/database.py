import logging

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.collection import Collection
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.config.settings import settings

logger = logging.getLogger(__name__)

_client: MongoClient = MongoClient(settings.mongodb_uri)
_database: Database = _client[settings.mongodb_db_name]


def get_db() -> Database:
    return _database


def get_collection(collection_name: str) -> Collection:
    return _database[collection_name]


def ping_database() -> bool:
    try:
        _client.admin.command("ping")
        return True
    except PyMongoError:
        logger.exception("Unable to reach MongoDB.")
        return False


def ensure_indexes() -> None:
    users_collection = get_collection("users")
    expenses_collection = get_collection("expenses")
    budgets_collection = get_collection("budgets")
    recurring_collection = get_collection("recurring_expenses")
    goals_collection = get_collection("savings_goals")
    otp_collection = get_collection("auth_otps")
    sessions_collection = get_collection("sessions")

    # Older builds stored explicit null values for optional identifier fields.
    # With unique sparse indexes, multiple explicit nulls can collide.
    users_collection.update_many({"email": None}, {"$unset": {"email": ""}})
    users_collection.update_many({"phone": None}, {"$unset": {"phone": ""}})

    users_collection.create_index([("user_id", ASCENDING)], unique=True)
    users_collection.create_index([("email", ASCENDING)], unique=True, sparse=True)
    users_collection.create_index([("phone", ASCENDING)], unique=True, sparse=True)
    expenses_collection.create_index([("user_id", ASCENDING), ("expense_date", DESCENDING)])
    expenses_collection.create_index([("user_id", ASCENDING), ("category", ASCENDING)])
    expenses_collection.create_index([("recurring_expense_id", ASCENDING)])
    budgets_collection.create_index([("user_id", ASCENDING)], unique=True)
    recurring_collection.create_index([("user_id", ASCENDING), ("active", ASCENDING)])
    recurring_collection.create_index([("user_id", ASCENDING), ("next_run_date", ASCENDING)])
    goals_collection.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])
    otp_collection.create_index([("otp_session_id", ASCENDING)], unique=True)
    otp_collection.create_index([("identifier", ASCENDING), ("created_at", DESCENDING)])
    sessions_collection.create_index([("access_token", ASCENDING)], unique=True)
    sessions_collection.create_index([("user_id", ASCENDING), ("created_at", DESCENDING)])

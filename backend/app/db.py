from sqlmodel import SQLModel, Session, create_engine

from app.config import settings

engine = create_engine(
    f"sqlite:///{(settings.data_dir / 'segyview.db').as_posix()}",
    connect_args={"check_same_thread": False},
)


def init_db() -> None:
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    SQLModel.metadata.create_all(engine)


def get_session() -> Session:
    return Session(engine)

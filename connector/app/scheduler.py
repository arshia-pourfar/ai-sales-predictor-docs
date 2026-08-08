"""Background sync worker using APScheduler.

Every SYNC_INTERVAL_SECONDS the worker re-reads the saved connections registry
and syncs products / orders / customers for each active connection.
"""

import asyncio
import logging
from datetime import datetime, timezone

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from .config import settings
from .services.connection_store import _set_sync_status, list_connections
from .sync.runner import run_sync

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def sync_all_connections() -> None:
    records = list_connections()
    if not records:
        logger.debug("No saved connections; nothing to background-sync.")
        return

    logger.info("Background sync starting for %d connections", len(records))
    for record in records:
        if not record.is_active:
            continue
        store_id = record.store_id or record.id
        for kind in ("products", "orders", "customers", "sales"):
            try:
                result = await run_sync(
                    connection_id=record.id,
                    inline=None,
                    kind=kind,
                    limit=1000,
                )
                status = "success" if result.get("success") else "failed"
                gone = logger.info if result.get("success") else logger.warning
                gone("sync %s for store=%s -> %s (%d rows): %s",
                     kind, store_id, status, result.get("count", 0), result.get("errors"))
                _set_sync_status(record.id, status, str(result.get("errors") or ""))
            except Exception as exc:  # noqa: BLE001
                logger.error("sync %s failed for %s: %s", kind, store_id, exc)
                _set_sync_status(record.id, "failed", str(exc))
    logger.info("Background sync cycle finished")


def start_scheduler() -> None:
    if not settings.sync_enabled:
        logger.info("Background sync disabled (SYNC_ENABLED=false)")
        return
    if scheduler.running:
        return
    interval = max(60, settings.sync_interval_seconds)
    scheduler.add_job(
        sync_all_connections,
        trigger="interval",
        seconds=interval,
        id="sync-all",
        replace_existing=True,
        next_run_time=datetime.now(timezone.utc),
    )
    scheduler.start()
    logger.info("Background scheduler started (interval=%ss)", interval)


def shutdown_scheduler() -> None:
    if scheduler.running:
        scheduler.shutdown(wait=False)
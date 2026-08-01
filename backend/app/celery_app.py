import os
from celery import Celery

broker = os.environ.get("CELERY_BROKER_URL", "redis://redis:6379/0")
backend_url = os.environ.get("CELERY_RESULT_BACKEND", broker)

celery_app = Celery("ssnsnuc_certificates", broker=broker, backend=backend_url)
celery_app.conf.task_routes = {"app.tasks.generate_job_task": {"queue": "generation"}}

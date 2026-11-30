FROM python:3.12-slim

WORKDIR /app

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY backend/alembic ./alembic
COPY backend/alembic.ini ./alembic.ini
COPY backend/sql ./sql
COPY Mumbai-Navi-Mumbai-Fare-Rules.csv /data/Mumbai-Navi-Mumbai-Fare-Rules.csv

ENV FARE_RULES_CSV_PATH=/data/Mumbai-Navi-Mumbai-Fare-Rules.csv
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

FROM python:3.12-alpine
WORKDIR /app
COPY forwarder.py /app/forwarder.py
USER 999:999
ENTRYPOINT ["python", "-u", "/app/forwarder.py"]

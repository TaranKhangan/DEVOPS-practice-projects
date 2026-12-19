#getting base image
FROM python:3.12-slim

#creating working directory inside container
WORKDIR /app

#Copy requirements file on container
COPY requirements.txt .

#Installation of dependencies
RUN pip install --no-cache-dir -r requirements.txt

#copy application code inside container
COPY app.py .

#exposing ports
EXPOSE 5000

#starting app
CMD ["python", "app.py"]


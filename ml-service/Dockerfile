FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for building packages
RUN apt-get update && apt-get install -y build-essential gcc g++ make && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code
COPY . .

# Expose the port the app runs on
EXPOSE 8000

# Set the Python path
ENV PYTHONPATH=/app

# Command to run the application
CMD ["uvicorn", "simple_app:app", "--host", "0.0.0.0", "--port", "8000"]
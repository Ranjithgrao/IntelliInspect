# IntelliInspect - Real-Time Predictive Quality Control

## Project Overview

IntelliInspect is a full-stack AI-powered application for real-time quality control prediction using machine learning. The system processes sensor data, trains XGBoost models, and provides real-time prediction simulation with streaming capabilities.

## Architecture

The system follows a microservices architecture with three main components:

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│  Angular        │     │  ASP.NET Core   │     │  Python         │
│  Frontend       │◄────►  Backend        │◄────►  ML Service     │
│                 │     │                 │     │                 │
└─────────────────┘     └─────────────────┘     └─────────────────┘
       Port 80               Port 5000              Port 8000
```

### Components

1. **Angular Frontend**
   - User interface for data upload, configuration, model training, and visualization
   - Built with Angular 15 and Angular Material
   - Features responsive design and interactive charts

2. **ASP.NET Core Backend**
   - RESTful API for data management and business logic
   - Handles user authentication and authorization
   - Manages dataset metadata and coordinates with ML service

3. **Python ML Service**
   - Implements machine learning algorithms for anomaly detection
   - Processes datasets and trains models
   - Provides real-time prediction capabilities

## Features

- **Dataset Management**: Upload, validate, and manage time-series datasets
- **Date Range Configuration**: Define training, testing, and simulation periods
- **Model Training**: Train and evaluate multiple machine learning algorithms
- **Real-time Simulation**: Visualize anomaly detection in real-time with adjustable parameters
- **Interactive Visualization**: Explore data and results through interactive charts

## Setup Instructions

### Prerequisites

- Docker and Docker Compose
- Git

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/IntelliInspect.git
   cd IntelliInspect
   ```

2. Start the application using Docker Compose:
   ```bash
   docker-compose up -d
   ```

3. Access the application:
   - Frontend: http://localhost:80
   - Backend API: http://localhost:5000
   - ML Service API: http://localhost:8000

### Manual Setup (Development)

#### Frontend

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm start
   ```

4. Access the frontend at http://localhost:4200

#### Backend

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Restore dependencies:
   ```bash
   dotnet restore
   ```

3. Run the application:
   ```bash
   dotnet run
   ```

4. Access the API at http://localhost:5000

#### ML Service

1. Navigate to the ml-service directory:
   ```bash
   cd ml-service
   ```

2. Create a virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the service:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```

5. Access the API at http://localhost:8000

## Usage Guide

### 1. Upload Dataset

1. Navigate to the "Upload Dataset" section
2. Drag and drop your CSV file or click to browse
3. The system will validate the file format and extract metadata
4. Review the dataset preview and confirm

### 2. Configure Date Ranges

1. Navigate to the "Date Ranges" section
2. Set the training period for model learning
3. Set the testing period for model evaluation
4. Set the simulation period for anomaly detection
5. Validate the date ranges to ensure they are sequential and non-overlapping

### 3. Train Model

1. Navigate to the "Model Training" section
2. Select an algorithm (Random Forest, Gradient Boosting, Neural Network, or SVM)
3. Configure hyperparameters as needed
4. Click "Train Model" and wait for the process to complete
5. Review the evaluation metrics to assess model performance

### 4. Run Prediction Simulation

1. Navigate to the "Prediction" section
2. Set the simulation speed and confidence threshold
3. Click "Start Simulation" to begin
4. Observe the real-time chart showing actual values, predictions, and anomalies
5. Use the controls to pause, resume, or reset the simulation

## Data Format

The system accepts CSV files with the following requirements:

- Must contain a timestamp column
- Must contain at least one numeric feature column
- Timestamps should be in a standard format (e.g., YYYY-MM-DD HH:MM:SS)

Example:

```
timestamp,temperature,pressure,vibration
2023-01-01 00:00:00,23.5,101.3,0.02
2023-01-01 00:05:00,23.7,101.2,0.03
...
```

## Supported Algorithms

1. **Random Forest**
   - Ensemble learning method using multiple decision trees
   - Good for handling non-linear relationships

2. **Gradient Boosting**
   - Sequential construction of trees to correct previous errors
   - Often provides high accuracy

3. **Neural Network**
   - Deep learning approach for complex pattern recognition
   - Requires more data but can capture intricate relationships

4. **Support Vector Machine**
   - Effective in high-dimensional spaces
   - Works well with clear margins of separation

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Angular Material for UI components
- Chart.js for data visualization
- scikit-learn for machine learning algorithms
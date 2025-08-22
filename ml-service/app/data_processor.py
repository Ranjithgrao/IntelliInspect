import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import os
from typing import Tuple, Dict, Any

class DataProcessor:
    def __init__(self, data_dir: str = "../data"):
        """Initialize the data processor.
        
        Args:
            data_dir: Directory where data files are stored
        """
        self.data_dir = data_dir
        os.makedirs(data_dir, exist_ok=True)
        
    def process_uploaded_file(self, file_path: str, session_id: str = None) -> Dict[str, Any]:
        """Process the uploaded CSV file and add synthetic timestamps if needed.
        
        Args:
            file_path: Path to the uploaded CSV file
            session_id: Session ID for storing processed data
            
        Returns:
            Dictionary containing metadata about the processed file
        """
        # Read the CSV file
        df = pd.read_csv(file_path)
        
        # Check if 'Response' column exists
        if 'Response' not in df.columns:
            raise ValueError("The uploaded file must contain a 'Response' column")
        
        # Check if synthetic_timestamp column already exists
        if 'synthetic_timestamp' not in df.columns:
            # Generate synthetic timestamps as per requirements (starting from 2021-01-01)
            start_date = datetime(2021, 1, 1)  # Starting from January 1, 2021
            timestamps = [start_date + timedelta(seconds=i) for i in range(len(df))]
            df['synthetic_timestamp'] = timestamps
        
        # Save the processed file in session-specific directory if session_id provided
        if session_id:
            session_data_dir = os.path.join(self.data_dir, session_id)
            os.makedirs(session_data_dir, exist_ok=True)
            processed_file_path = os.path.join(session_data_dir, 'processed_data.csv')
        else:
            # Fallback to original behavior
            processed_file_path = os.path.join(self.data_dir, 'processed_data.csv')
            
        df.to_csv(processed_file_path, index=False)
        
        # Calculate metadata
        metadata = {
            "total_records": len(df),
            "total_columns": len(df.columns),
            "pass_rate": (df['Response'].sum() / len(df)) * 100,
            "date_range": {
                "start": df['synthetic_timestamp'].min(),
                "end": df['synthetic_timestamp'].max()
            }
        }
        
        return metadata
    
    def get_data_for_date_range(self, start_date: str, end_date: str) -> pd.DataFrame:
        """Get data for a specific date range.
        
        Args:
            start_date: Start date in format 'YYYY-MM-DD'
            end_date: End date in format 'YYYY-MM-DD'
            
        Returns:
            DataFrame containing data for the specified date range
        """
        processed_file_path = os.path.join(self.data_dir, 'processed_data.csv')
        if not os.path.exists(processed_file_path):
            raise FileNotFoundError("Processed data file not found. Please upload and process a file first.")
        
        df = pd.read_csv(processed_file_path)
        df['synthetic_timestamp'] = pd.to_datetime(df['synthetic_timestamp'])
        
        # Filter by date range
        start = pd.to_datetime(start_date)
        end = pd.to_datetime(end_date)
        filtered_df = df[(df['synthetic_timestamp'] >= start) & (df['synthetic_timestamp'] <= end)]
        
        return filtered_df
    
    def validate_date_ranges(self, session_id: str, train_start: str, train_end: str, 
                           test_start: str, test_end: str,
                           sim_start: str, sim_end: str) -> Dict[str, Any]:
        """Validate that the selected date ranges are sequential and non-overlapping.
        
        Args:
            session_id: Session ID to identify the data
            train_start: Training start date
            train_end: Training end date
            test_start: Testing start date
            test_end: Testing end date
            sim_start: Simulation start date
            sim_end: Simulation end date
            
        Returns:
            Dictionary containing validation status and record counts
        """
        # Look for processed data in session-specific directory
        session_data_dir = os.path.join(self.data_dir, session_id)
        processed_file_path = os.path.join(session_data_dir, 'processed_data.csv')
        
        if not os.path.exists(processed_file_path):
            raise FileNotFoundError(f"Processed data file not found for session {session_id}. Please upload and process a file first.")
        
        df = pd.read_csv(processed_file_path)
        df['synthetic_timestamp'] = pd.to_datetime(df['synthetic_timestamp'])
        
        # Convert dates to datetime
        train_start_dt = pd.to_datetime(train_start)
        train_end_dt = pd.to_datetime(train_end)
        test_start_dt = pd.to_datetime(test_start)
        test_end_dt = pd.to_datetime(test_end)
        sim_start_dt = pd.to_datetime(sim_start)
        sim_end_dt = pd.to_datetime(sim_end)
        
        # Check if dates are in order
        is_valid = (
            train_start_dt <= train_end_dt and
            train_end_dt < test_start_dt and
            test_start_dt <= test_end_dt and
            test_end_dt < sim_start_dt and
            sim_start_dt <= sim_end_dt
        )
        
        # Check if all dates are within the dataset range
        min_date = df['synthetic_timestamp'].min()
        max_date = df['synthetic_timestamp'].max()
        is_within_range = (
            train_start_dt >= min_date and
            sim_end_dt <= max_date
        )
        
        # Count records in each period
        train_count = len(df[(df['synthetic_timestamp'] >= train_start_dt) & 
                           (df['synthetic_timestamp'] <= train_end_dt)])
        test_count = len(df[(df['synthetic_timestamp'] >= test_start_dt) & 
                          (df['synthetic_timestamp'] <= test_end_dt)])
        sim_count = len(df[(df['synthetic_timestamp'] >= sim_start_dt) & 
                         (df['synthetic_timestamp'] <= sim_end_dt)])
        
        # Calculate monthly breakdown for visualization
        df['month'] = df['synthetic_timestamp'].dt.to_period('M')
        monthly_counts = df.groupby('month').size().reset_index()
        monthly_counts['month'] = monthly_counts['month'].astype(str)
        
        # Create monthly data for timeline chart
        monthly_data = []
        for _, row in monthly_counts.iterrows():
            month_start = pd.to_datetime(row['month'])
            month_end = month_start + pd.offsets.MonthEnd(1)
            
            # Count records by period for this month
            month_data = df[df['month'] == row['month']]
            training_count = 0
            testing_count = 0
            simulation_count = 0
            
            if month_end <= train_end_dt and month_start >= train_start_dt:
                training_count = len(month_data)
            elif month_end <= test_end_dt and month_start >= test_start_dt:
                testing_count = len(month_data)
            elif month_end <= sim_end_dt and month_start >= sim_start_dt:
                simulation_count = len(month_data)
                
            monthly_data.append({
                "month": row['month'],
                "trainingCount": training_count,
                "testingCount": testing_count,
                "simulationCount": simulation_count
            })
        
        valid = is_valid and is_within_range
        message = "Date ranges are valid and sequential" if valid else "Date ranges must be sequential and within dataset bounds"
        
        return {
            "valid": valid,
            "message": message,
            "training": {
                "duration": (train_end_dt - train_start_dt).days + 1,
                "recordCount": train_count
            },
            "testing": {
                "duration": (test_end_dt - test_start_dt).days + 1,
                "recordCount": test_count
            },
            "simulation": {
                "duration": (sim_end_dt - sim_start_dt).days + 1,
                "recordCount": sim_count
            },
            "monthlyData": monthly_data
        }
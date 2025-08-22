import pandas as pd
import numpy as np
import os
import joblib
from typing import Tuple, Dict, Any, List
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
import xgboost as xgb

class ModelTrainer:
    def __init__(self, model_dir: str = "../models", data_dir: str = "../data"):
        """Initialize the model trainer.
        
        Args:
            model_dir: Directory to save trained models
            data_dir: Directory where data files are stored
        """
        self.model_dir = model_dir
        self.data_dir = data_dir
        os.makedirs(model_dir, exist_ok=True)
        self.model_path = os.path.join(model_dir, "model.joblib")
        self.scaler_path = os.path.join(model_dir, "scaler.joblib")
        
    def preprocess_data(self, df: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray]:
        """Preprocess the data for training or prediction.
        
        Args:
            df: DataFrame containing the data
            
        Returns:
            Tuple of features (X) and target (y) if available
        """
        # Drop non-feature columns
        feature_df = df.drop(['synthetic_timestamp'], axis=1, errors='ignore')
        
        # Check if Response column exists (for training data)
        if 'Response' in feature_df.columns:
            y = feature_df['Response'].values
            X = feature_df.drop(['Response'], axis=1).values
        else:
            y = None
            X = feature_df.values
        
        # Apply scaling if scaler exists
        if os.path.exists(self.scaler_path) and X is not None:
            scaler = joblib.load(self.scaler_path)
            X = scaler.transform(X)
        
        return X, y
    
    def train_and_evaluate(self, train_df: pd.DataFrame, test_df: pd.DataFrame) -> Dict[str, Any]:
        """Train a model and evaluate its performance.
        
        Args:
            train_df: DataFrame containing training data
            test_df: DataFrame containing testing data
            
        Returns:
            Dictionary containing evaluation metrics
        """
        # Preprocess training data
        print(f"🔄 Starting model training...")
        print(f"📊 Training data shape: {train_df.shape}")
        print(f"📊 Test data shape: {test_df.shape}")
        
        X_train, y_train = self.preprocess_data(train_df)
        print(f"✅ Training features shape: {X_train.shape}")
        print(f"✅ Training target distribution: {np.bincount(y_train)}")
        
        # Create and fit scaler
        print(f"🔧 Fitting StandardScaler...")
        scaler = StandardScaler()
        X_train = scaler.fit_transform(X_train)
        joblib.dump(scaler, self.scaler_path)
        print(f"💾 Scaler saved to: {self.scaler_path}")
        
        # Train XGBoost model
        print(f"🤖 Initializing XGBoost classifier...")
        model = xgb.XGBClassifier(
            objective='binary:logistic',
            n_estimators=100,
            max_depth=4,
            learning_rate=0.1,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42
        )
        print(f"📋 Model parameters: {model.get_params()}")
        
        # Track training metrics
        train_metrics = []
        eval_metrics = []
        
        # Train the model with early stopping
        X_train_sub, X_val, y_train_sub, y_val = train_test_split(
            X_train, y_train, test_size=0.2, random_state=42
        )
        
        model.fit(
            X_train_sub, y_train_sub,
            eval_set=[(X_train_sub, y_train_sub), (X_val, y_val)],
            eval_metric='logloss',
            early_stopping_rounds=10,
            verbose=False
        )
        
        # Save the model
        joblib.dump(model, self.model_path)
        
        # Get training history
        results = model.evals_result()
        for i in range(len(results['validation_0']['logloss'])):
            train_metrics.append({
                'epoch': i,
                'loss': results['validation_0']['logloss'][i],
                'accuracy': 1 - results['validation_0']['logloss'][i]  # Approximation
            })
            if i < len(results['validation_1']['logloss']):
                eval_metrics.append({
                    'epoch': i,
                    'loss': results['validation_1']['logloss'][i],
                    'accuracy': 1 - results['validation_1']['logloss'][i]  # Approximation
                })
        
        # Evaluate on test data
        X_test, y_test = self.preprocess_data(test_df)
        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)[:, 1]
        
        # Calculate metrics
        accuracy = accuracy_score(y_test, y_pred)
        precision = precision_score(y_test, y_pred)
        recall = recall_score(y_test, y_pred)
        f1 = f1_score(y_test, y_pred)
        
        # Calculate confusion matrix
        cm = confusion_matrix(y_test, y_pred)
        tn, fp, fn, tp = cm.ravel()
        
        return {
            "accuracy": float(accuracy * 100),
            "precision": float(precision * 100),
            "recall": float(recall * 100),
            "f1_score": float(f1 * 100),
            "confusion_matrix": {
                "true_positive": int(tp),
                "false_positive": int(fp),
                "true_negative": int(tn),
                "false_negative": int(fn)
            },
            "training_history": train_metrics,
            "validation_history": eval_metrics
        }
    
    def predict(self, input_df: pd.DataFrame) -> Tuple[int, float]:
        """Make a prediction for new data.
        
        Args:
            input_df: DataFrame containing input features
            
        Returns:
            Tuple of prediction (0 or 1) and confidence score
        """
        if not os.path.exists(self.model_path) or not os.path.exists(self.scaler_path):
            raise FileNotFoundError("Model or scaler not found. Please train the model first.")
        
        # Load model and scaler
        model = joblib.load(self.model_path)
        scaler = joblib.load(self.scaler_path)
        
        # Preprocess input data
        X, _ = self.preprocess_data(input_df)
        X = scaler.transform(X)
        
        # Make prediction
        prediction = model.predict(X)[0]
        probabilities = model.predict_proba(X)[0]
        confidence = probabilities[1] if prediction == 1 else probabilities[0]
        
        return int(prediction), float(confidence)
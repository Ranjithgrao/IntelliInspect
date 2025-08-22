import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ModelService {
  private baseUrl = environment.apiUrl || '';
  
  constructor(private http: HttpClient) { }
  
  /**
   * Train a machine learning model with the specified algorithm and hyperparameters
   * @param trainingRequest Object containing sessionId, algorithm, hyperparameters, and date ranges
   * @returns Observable with training progress and results
   */
  trainModel(trainingRequest: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/api/model/train`, trainingRequest, {
      reportProgress: true,
      observe: 'events'
    }).pipe(
      map((event: HttpEvent<any>) => {
        switch (event.type) {
          case HttpEventType.UploadProgress:
            // Calculate upload progress
            const progress = Math.round(100 * event.loaded / (event.total || 100));
            return { type: 'progress', progress };
            
          case HttpEventType.Response:
            // Return the complete response
            return { 
              type: 'complete', 
              results: event.body
            };
            
          default:
            return { type: 'other', event };
        }
      })
    );
  }
  
  /**
   * Get the list of trained models
   * @returns Observable with list of models
   */
  getModels(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/api/model/list`);
  }
  
  /**
   * Get details for a specific model
   * @param modelId The ID of the model to retrieve
   * @returns Observable with model details
   */
  getModelDetails(modelId: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/model/${modelId}`);
  }
  
  /**
   * Delete a trained model
   * @param modelId The ID of the model to delete
   * @returns Observable with deletion result
   */
  deleteModel(modelId: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/api/model/${modelId}`);
  }
  
  /**
   * Run a prediction using the trained model
   * @param modelId The ID of the model to use for prediction
   * @param predictionData The data to use for prediction
   * @returns Observable with prediction results
   */
  runPrediction(modelId: string, predictionData: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/api/model/predict`, predictionData);
  }

  /**
   * Run simulation with the given parameters
   * @param simulationRequest Object containing sessionId, simulation start and end dates
   * @returns Observable with simulation data
   */
  runSimulation(simulationRequest: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/api/model/simulate`, simulationRequest);
  }

  /**
   * Validate date ranges for the current session
   * @param dateRangeRequest Object containing sessionId and date ranges
   * @returns Observable with validation results
   */
  validateDateRanges(dateRangeRequest: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/api/validate-date-ranges`, dateRangeRequest);
  }
}

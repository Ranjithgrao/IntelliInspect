import { Injectable } from '@angular/core';
import { HttpClient, HttpEvent, HttpEventType, HttpRequest, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface DatasetMetadata {
  filename?: string;
  fileName: string;
  rowCount: number; // Primary properties
  columnCount: number;
  passRate: number;
  date_range?: {
    start: string;
    end: string;
  };
  dateRangeStart: string;
  dateRangeEnd: string;
  columns?: string[];
  hasSyntheticTimestamps?: boolean;
  sampleData?: any[];
  // Legacy properties for compatibility
  total_records?: number;
  total_columns?: number;
  pass_rate?: number;
  totalRecords: number;
  totalColumns: number;
}

@Injectable({
  providedIn: 'root'
})
export class DatasetService {
  private baseUrl = environment.apiUrl ? `${environment.apiUrl}/api/datasets` : '/api/datasets';

  constructor(private http: HttpClient) {}

  uploadDataset(file: File, sessionId: string, onProgress?: (percentage: number) => void): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);

    const params = new HttpParams().set('sessionId', sessionId);
    const req = new HttpRequest('POST', `${this.baseUrl}/upload`, formData, {
      reportProgress: true,
      params: params
    });

    return this.http.request(req).pipe(
      map((event: HttpEvent<any>) => {
        switch (event.type) {
          case HttpEventType.UploadProgress:
            if (event.total && onProgress) {
              const percentage = Math.round(100 * event.loaded / event.total);
              onProgress(percentage);
            }
            return { type: 'progress', percentage: 0 };
          case HttpEventType.Response:
            // Transform the response to match frontend expectations
            const responseBody = event.body;
            const metadata = responseBody.metadata;
            return {
              type: 'complete',
              sessionId: responseBody.sessionId,
              filename: metadata.fileName,
              fileName: metadata.fileName,
              rowCount: metadata.totalRecords,
              columnCount: metadata.totalColumns,
              passRate: metadata.passRate,
              date_range: {
                start: metadata.dateRangeStart,
                end: metadata.dateRangeEnd
              },
              dateRangeStart: metadata.dateRangeStart,
              dateRangeEnd: metadata.dateRangeEnd,
              hasSyntheticTimestamps: true,
              // Keep original properties for compatibility
              totalRecords: metadata.totalRecords,
              totalColumns: metadata.totalColumns,
              total_records: metadata.totalRecords,
              total_columns: metadata.totalColumns,
              pass_rate: metadata.passRate,
              nextStep: responseBody.nextStep
            };
          default:
            return { type: 'other' };
        }
      }),
      catchError(error => {
        return throwError(() => new Error(`Error uploading file: ${error.message}`));
      })
    );
  }

  getDatasetPreview(datasetId: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/${datasetId}/preview`).pipe(
      catchError(error => {
        return throwError(() => new Error(`Error fetching dataset preview: ${error.message}`));
      })
    );
  }

  getDatasetMetadata(sessionId: string): Observable<DatasetMetadata> {
    return this.http.get<DatasetMetadata>(`${this.baseUrl}/${sessionId}/metadata`).pipe(
      catchError(error => {
        return throwError(() => new Error(`Error fetching dataset metadata: ${error.message}`));
      })
    );
  }

  deleteDataset(datasetId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${datasetId}`).pipe(
      catchError(error => {
        return throwError(() => new Error(`Error deleting dataset: ${error.message}`));
      })
    );
  }
}
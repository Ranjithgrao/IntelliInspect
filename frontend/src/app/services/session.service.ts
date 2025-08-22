import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface SessionInfo {
  sessionId: string;
  currentStep: number;
  createdAt: string;
  lastAccessedAt: string;
  hasDataset: boolean;
  hasDateRanges: boolean;
  hasTrainingResults: boolean;
  simulationState: 'not_started' | 'running' | 'completed';
}

export interface DatasetMetadata {
  fileName: string;
  totalRecords: number;
  totalColumns: number;
  passRate: number;
  dateRangeStart: string;
  dateRangeEnd: string;
}

@Injectable({
  providedIn: 'root'
})
export class SessionService {
  private baseUrl = environment.apiUrl ? `${environment.apiUrl}/api` : '/api';
  private sessionIdSubject = new BehaviorSubject<string | null>(null);
  private sessionInfoSubject = new BehaviorSubject<SessionInfo | null>(null);

  public sessionId$ = this.sessionIdSubject.asObservable();
  public sessionInfo$ = this.sessionInfoSubject.asObservable();

  constructor(private http: HttpClient) {
    // Check if there's a saved session ID in localStorage as fallback
    const savedSessionId = localStorage.getItem('workflowSessionId');
    if (savedSessionId) {
      this.sessionIdSubject.next(savedSessionId);
      this.loadSessionInfo(savedSessionId).subscribe();
    }
  }

  createSession(): Observable<string> {
    return this.http.post<{ sessionId: string }>(`${this.baseUrl}/sessions/create`, {}).pipe(
      tap(response => {
        this.sessionIdSubject.next(response.sessionId);
        localStorage.setItem('workflowSessionId', response.sessionId);
      }),
      map(response => response.sessionId)
    );
  }

  getCurrentSessionId(): string | null {
    return this.sessionIdSubject.value;
  }

  loadSessionInfo(sessionId: string): Observable<SessionInfo> {
    return this.http.get<SessionInfo>(`${this.baseUrl}/sessions/${sessionId}`).pipe(
      tap(sessionInfo => {
        this.sessionInfoSubject.next(sessionInfo);
      })
    );
  }

  resetSession(): Observable<any> {
    const sessionId = this.getCurrentSessionId();
    if (!sessionId) {
      throw new Error('No active session');
    }

    return this.http.post(`${this.baseUrl}/sessions/${sessionId}/reset`, {}).pipe(
      tap(() => {
        this.loadSessionInfo(sessionId).subscribe();
      })
    );
  }

  deleteSession(): Observable<any> {
    const sessionId = this.getCurrentSessionId();
    if (!sessionId) {
      throw new Error('No active session');
    }

    return this.http.delete(`${this.baseUrl}/sessions/${sessionId}`).pipe(
      tap(() => {
        this.sessionIdSubject.next(null);
        this.sessionInfoSubject.next(null);
        localStorage.removeItem('workflowSessionId');
      })
    );
  }

  // Ensure we have a valid session
  ensureSession(): Observable<string> {
    const currentSessionId = this.getCurrentSessionId();
    if (currentSessionId) {
      return this.loadSessionInfo(currentSessionId).pipe(
        map(() => currentSessionId)
      );
    } else {
      return this.createSession();
    }
  }

  // Get current step for navigation
  getCurrentStep(): number {
    const sessionInfo = this.sessionInfoSubject.value;
    return sessionInfo?.currentStep || 1;
  }

  // Check if we can navigate to a specific step
  canNavigateToStep(step: number): boolean {
    const sessionInfo = this.sessionInfoSubject.value;
    if (!sessionInfo) return step === 1;

    switch (step) {
      case 1: return true; // Always can go to upload
      case 2: return sessionInfo.hasDataset;
      case 3: return sessionInfo.hasDataset && sessionInfo.hasDateRanges;
      case 4: return sessionInfo.hasDataset && sessionInfo.hasDateRanges && sessionInfo.hasTrainingResults;
      default: return false;
    }
  }
}

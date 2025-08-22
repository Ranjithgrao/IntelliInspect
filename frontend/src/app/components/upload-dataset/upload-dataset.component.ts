import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { DatasetService } from '../../services/dataset.service';
import { SessionService } from '../../services/session.service';

interface DatasetSummary {
  totalRecords: number;
  totalColumns: number;
  passRate: number;
  dateRange: string;
  filename?: string;
}

@Component({
  selector: 'app-upload-dataset',
  templateUrl: './upload-dataset.component.html',
  styleUrls: ['./upload-dataset.component.scss']
})
export class UploadDatasetComponent implements OnInit {
  isUploading = false;
  selectedFile: File | null = null;
  datasetSummary: DatasetSummary | null = null;
  uploadSuccess = false;
  isDragOver = false;
  currentSessionId: string | null = null;
  
  constructor(
    private datasetService: DatasetService,
    private sessionService: SessionService,
    private snackBar: MatSnackBar,
    private router: Router
  ) {}
  
  ngOnInit(): void {
    // Ensure we have a session and check current state
    this.sessionService.ensureSession().subscribe({
      next: (sessionId) => {
        this.currentSessionId = sessionId;
        this.sessionService.loadSessionInfo(sessionId).subscribe({
          next: (sessionInfo) => {
            // If we already have a dataset in this session, show the summary
            if (sessionInfo.hasDataset) {
              this.loadDatasetSummary(sessionId);
            }
          },
          error: (error) => {
            console.error('Error loading session info:', error);
          }
        });
      },
      error: (error) => {
        console.error('Error ensuring session:', error);
        this.snackBar.open('Error initializing session', 'Close', { duration: 3000 });
      }
    });
  }

  private loadDatasetSummary(sessionId: string): void {
    this.datasetService.getDatasetMetadata(sessionId).subscribe({
      next: (metadata) => {
        this.datasetSummary = {
          filename: metadata.fileName,
          totalRecords: metadata.totalRecords,
          totalColumns: metadata.totalColumns,
          passRate: metadata.passRate,
          dateRange: `${metadata.dateRangeStart} to ${metadata.dateRangeEnd}`
        };
        this.uploadSuccess = true;
      },
      error: (error) => {
        console.error('Error loading dataset metadata:', error);
      }
    });
  }
  
  get selectedFileName(): string {
    return this.selectedFile?.name || '';
  }

  get datasetTotalRecords(): number {
    return this.datasetSummary?.totalRecords || 0;
  }

  get datasetTotalColumns(): number {
    return this.datasetSummary?.totalColumns || 0;
  }

  get datasetPassRate(): number {
    return this.datasetSummary?.passRate || 0;
  }

  get datasetDateRange(): string {
    return this.datasetSummary?.dateRange || '';
  }
  
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.selectedFile = file;
      this.uploadSuccess = false;
      this.datasetSummary = null;
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;
    
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        this.selectedFile = file;
        this.uploadSuccess = false;
        this.datasetSummary = null;
      } else {
        this.snackBar.open('Please select a CSV file', 'Close', { duration: 3000 });
      }
    }
  }

  getFileSize(): string {
    if (!this.selectedFile) return '';
    const bytes = this.selectedFile.size;
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
  
  uploadDataset(): void {
    if (!this.selectedFile) {
      this.snackBar.open('Please select a file to upload', 'Close', { duration: 5000 });
      return;
    }

    if (!this.currentSessionId) {
      this.snackBar.open('No active session. Please refresh the page.', 'Close', { duration: 5000 });
      return;
    }
    
    this.isUploading = true;
    
    this.datasetService.uploadDataset(this.selectedFile, this.currentSessionId).pipe(
      finalize(() => {
        this.isUploading = false;
      })
    ).subscribe({
      next: (response: any) => {
        if (response.type === 'complete') {
          console.log('Upload response:', response);
          
          // Create dataset summary from response
          this.datasetSummary = {
            filename: response.fileName || response.filename,
            totalRecords: response.totalRecords || 0,
            totalColumns: response.totalColumns || 0,
            passRate: response.passRate || 0,
            dateRange: `${response.dateRangeStart} to ${response.dateRangeEnd}`
          };
          
          this.uploadSuccess = true;
          this.snackBar.open('Dataset uploaded and processed successfully!', 'Close', { duration: 3000 });
          
          // Refresh session info to update navigation state
          this.sessionService.loadSessionInfo(this.currentSessionId!).subscribe();
        }
      },
      error: (error) => {
        console.error('Upload error:', error);
        this.snackBar.open(`Upload failed: ${error.message || 'Unknown error'}`, 'Close', { duration: 5000 });
      }
    });
  }

  navigateNext(): void {
    if (!this.uploadSuccess || !this.currentSessionId) {
      this.snackBar.open('Please upload a dataset first', 'Close', { duration: 3000 });
      return;
    }

    // Check if we can navigate to the next step
    if (this.sessionService.canNavigateToStep(2)) {
      this.router.navigate(['/date-ranges']);
    } else {
      this.snackBar.open('Cannot navigate to next step yet', 'Close', { duration: 3000 });
    }
  }
}
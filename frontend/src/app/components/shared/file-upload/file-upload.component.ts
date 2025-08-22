import { Component, EventEmitter, Input, Output } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

@Component({
  selector: 'app-file-upload',
  templateUrl: './file-upload.component.html',
  styleUrls: ['./file-upload.component.scss']
})
export class FileUploadComponent {
  @Input() acceptedFileTypes: string = '.csv';
  @Input() maxFileSize: number = 100 * 1024 * 1024; // 100MB default
  @Output() fileSelected = new EventEmitter<File>();
  
  dragOver = false;
  selectedFile: File | null = null;
  uploadProgress = 0;
  isUploading = false;
  
  constructor(private snackBar: MatSnackBar) {}
  
  onFileDropped(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;
    
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.handleFileInput(event.dataTransfer.files);
    }
  }
  
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = true;
  }
  
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.dragOver = false;
  }
  
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFileInput(input.files);
    }
  }
  
  private handleFileInput(files: FileList): void {
    const file = files[0];
    
    // Validate file type
    const fileExtension = file.name.split('.').pop()?.toLowerCase();
    const acceptedTypes = this.acceptedFileTypes.split(',').map(type => 
      type.trim().replace('.', '').toLowerCase()
    );
    
    if (!acceptedTypes.includes(fileExtension || '')) {
      this.snackBar.open(
        `Invalid file type. Please upload a file with extension: ${this.acceptedFileTypes}`, 
        'Close', 
        { duration: 5000 }
      );
      return;
    }
    
    // Validate file size
    if (file.size > this.maxFileSize) {
      this.snackBar.open(
        `File is too large. Maximum size is ${this.maxFileSize / (1024 * 1024)}MB`, 
        'Close', 
        { duration: 5000 }
      );
      return;
    }
    
    this.selectedFile = file;
    this.fileSelected.emit(file);
  }
  
  removeFile(): void {
    this.selectedFile = null;
    this.uploadProgress = 0;
  }
  
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
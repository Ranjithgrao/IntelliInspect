import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ModelService } from '../../services/model.service';

@Component({
  selector: 'app-model-training',
  templateUrl: './model-training.component.html',
  styleUrls: ['./model-training.component.scss']
})
export class ModelTrainingComponent implements OnInit, AfterViewInit {
  @ViewChild('trainingChart', { static: false }) trainingChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('performanceChart', { static: false }) performanceChartRef!: ElementRef<HTMLCanvasElement>;
  
  isTraining = false;
  trainingProgress = 0;
  trainingComplete = false;
  trainingError = false;
  evaluationResults: any = null;
  trainingChart: any = null;
  performanceChart: any = null;

  constructor(
    private router: Router,
    private snackBar: MatSnackBar,
    private modelService: ModelService
  ) {}

  ngOnInit(): void {
    // Check if date ranges are set
    const dateRanges = localStorage.getItem('dateRanges');
    if (!dateRanges) {
      this.snackBar.open('Please configure date ranges first', 'Close', { duration: 5000 });
      this.router.navigate(['/date-ranges']);
    }
  }

  trainModel(): void {
    this.isTraining = true;
    this.trainingProgress = 0;
    this.trainingComplete = false;
    this.trainingError = false;
    this.evaluationResults = null;
    
    // Get date ranges from local storage
    const dateRanges = JSON.parse(localStorage.getItem('dateRanges') || '{}');
    
    // Prepare training request with default algorithm
    const trainingRequest = {
      algorithm: 'random_forest',
      hyperparameters: {
        n_estimators: 100,
        max_depth: 10,
        min_samples_split: 2
      },
      dateRanges: dateRanges
    };
    
    // Start training
    this.modelService.trainModel(trainingRequest).subscribe({
      next: (event: any) => {
        if (event.type === 'progress') {
          this.trainingProgress = event.progress;
        } else if (event.type === 'complete') {
          this.trainingComplete = true;
          this.isTraining = false;
          this.evaluationResults = event.results;
          
          // Save model ID to local storage
          if (event.results?.model_id) {
            localStorage.setItem('modelId', event.results.model_id);
          }
          
          // Create charts after view updates
          setTimeout(() => {
            this.createTrainingChart();
            this.createPerformanceChart();
          }, 100);
          
          this.snackBar.open('Model training completed successfully!', 'Close', { duration: 5000 });
        }
      },
      error: (error) => {
        this.isTraining = false;
        this.trainingError = true;
        console.error('Error training model:', error);
        this.snackBar.open('Error training model. Please try again.', 'Close', { duration: 5000 });
      }
    });
  }

  proceedToPrediction(): void {
    this.router.navigate(['/prediction']);
  }

  resetTraining(): void {
    this.trainingComplete = false;
    this.evaluationResults = null;
    if (this.trainingChart) {
      this.trainingChart.destroy();
      this.trainingChart = null;
    }
    if (this.performanceChart) {
      this.performanceChart.destroy();
      this.performanceChart = null;
    }
  }

  ngAfterViewInit(): void {
    // Chart will be initialized after training completes
  }

  private createTrainingChart(): void {
    if (!this.trainingChartRef) {
      return;
    }

    const ctx = this.trainingChartRef.nativeElement.getContext('2d');
    if (ctx) {
      this.drawTrainingChart(ctx);
    }
  }

  private createPerformanceChart(): void {
    if (!this.performanceChartRef) {
      return;
    }

    const ctx = this.performanceChartRef.nativeElement.getContext('2d');
    if (ctx) {
      this.drawPerformanceChart(ctx);
    }
  }

  private drawTrainingChart(ctx: CanvasRenderingContext2D): void {
    const canvas = ctx.canvas;
    const width = canvas.width = 500;
    const height = canvas.height = 300;
    const padding = 60;
    const chartWidth = width - 2 * padding;
    const chartHeight = height - 2 * padding;

    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Sample training data (simulated for demo purposes)
    const epochs = Array.from({length: 10}, (_, i) => i + 1);
    const accuracy = [0.65, 0.72, 0.78, 0.82, 0.85, 0.87, 0.89, 0.90, 0.91, 0.92];
    const loss = [0.6, 0.5, 0.4, 0.35, 0.3, 0.25, 0.22, 0.20, 0.18, 0.16];

    // Draw axes
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, height - padding);
    ctx.lineTo(width - padding, height - padding);
    ctx.stroke();

    // Draw accuracy line
    ctx.strokeStyle = '#4CAF50';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < epochs.length; i++) {
      const x = padding + (i / (epochs.length - 1)) * chartWidth;
      const y = height - padding - (accuracy[i] * chartHeight);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Draw loss line
    ctx.strokeStyle = '#FF5722';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < epochs.length; i++) {
      const x = padding + (i / (epochs.length - 1)) * chartWidth;
      const y = height - padding - (loss[i] * chartHeight);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Draw legend
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(width - 150, 30, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.font = '12px Arial';
    ctx.fillText('Accuracy', width - 130, 42);

    ctx.fillStyle = '#FF5722';
    ctx.fillRect(width - 150, 50, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText('Loss', width - 130, 62);

    // Draw title
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Training Progress', width / 2, 25);
  }

  private drawPerformanceChart(ctx: CanvasRenderingContext2D): void {
    const canvas = ctx.canvas;
    const width = canvas.width = 400;
    const height = canvas.height = 300;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = 80;

    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Sample confusion matrix data
    const tp = 85; // True Positives
    const tn = 78; // True Negatives
    const fp = 12; // False Positives
    const fn = 15; // False Negatives
    const total = tp + tn + fp + fn;

    // Calculate angles
    const tpAngle = (tp / total) * 2 * Math.PI;
    const tnAngle = (tn / total) * 2 * Math.PI;
    const fpAngle = (fp / total) * 2 * Math.PI;
    const fnAngle = (fn / total) * 2 * Math.PI;

    let currentAngle = 0;

    // Draw True Positives
    ctx.fillStyle = '#4CAF50';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + tpAngle);
    ctx.closePath();
    ctx.fill();

    // Draw True Negatives
    currentAngle += tpAngle;
    ctx.fillStyle = '#2196F3';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + tnAngle);
    ctx.closePath();
    ctx.fill();

    // Draw False Positives
    currentAngle += tnAngle;
    ctx.fillStyle = '#FF9800';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + fpAngle);
    ctx.closePath();
    ctx.fill();

    // Draw False Negatives
    currentAngle += fpAngle;
    ctx.fillStyle = '#F44336';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + fnAngle);
    ctx.closePath();
    ctx.fill();

    // Draw inner circle (donut hole)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 0.6, 0, 2 * Math.PI);
    ctx.fill();

    // Draw legend
    const legendX = 20;
    const legendY = height - 120;
    
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(legendX, legendY, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.font = '12px Arial';
    ctx.fillText(`True Positives: ${tp}`, legendX + 20, legendY + 12);

    ctx.fillStyle = '#2196F3';
    ctx.fillRect(legendX, legendY + 25, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText(`True Negatives: ${tn}`, legendX + 20, legendY + 37);

    ctx.fillStyle = '#FF9800';
    ctx.fillRect(legendX, legendY + 50, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText(`False Positives: ${fp}`, legendX + 20, legendY + 62);

    ctx.fillStyle = '#F44336';
    ctx.fillRect(legendX, legendY + 75, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText(`False Negatives: ${fn}`, legendX + 20, legendY + 87);

    // Draw title
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Confusion Matrix', width / 2, 25);
  }
}
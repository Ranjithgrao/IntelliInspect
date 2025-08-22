import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { SessionService } from '../../services/session.service';
import { ModelService } from '../../services/model.service';
import { environment } from '../../../environments/environment';

interface DatePeriod {
  startDate: Date | null;
  endDate: Date | null;
}

interface ValidationResults {
  valid: boolean;
  message: string;
  training: {
    duration: number;
    recordCount: number;
  };
  testing: {
    duration: number;
    recordCount: number;
  };
  simulation: {
    duration: number;
    recordCount: number;
  };
  monthlyData: {
    month: string;
    trainingCount: number;
    testingCount: number;
    simulationCount: number;
  }[];
}

@Component({
  selector: 'app-date-ranges',
  templateUrl: './date-ranges.component.html',
  styleUrls: ['./date-ranges.component.scss']
})
export class DateRangesComponent implements OnInit, AfterViewInit {
  @ViewChild('timelineChart', { static: false }) timelineChartRef!: ElementRef<HTMLCanvasElement>;

  // Step indicator data
  steps = [
    { number: 1, label: 'Upload Dataset', completed: true },
    { number: 2, label: 'Select Date Ranges', completed: false, active: true },
    { number: 3, label: 'Train Model', completed: false },
    { number: 4, label: 'Prediction', completed: false }
  ];

  // Period data
  trainingPeriod: DatePeriod = { startDate: null, endDate: null };
  testingPeriod: DatePeriod = { startDate: null, endDate: null };
  simulationPeriod: DatePeriod = { startDate: null, endDate: null };

  // Validation states
  isValidating = false;
  isValidationSuccessful = false;
  validationMessage = '';
  validationResults: ValidationResults | null = null;

  // UI states
  selectedTabIndex = 0;
  minDate = new Date('2021-01-01');
  maxDate = new Date('2024-12-31');
  currentSessionId: string | null = null;
  
  constructor(
    private snackBar: MatSnackBar,
    private router: Router,
    private http: HttpClient,
    private sessionService: SessionService,
    private modelService: ModelService
  ) {}

  ngOnInit(): void {
    // Get current session and verify we can be here
    this.currentSessionId = this.sessionService.getCurrentSessionId();
    if (!this.currentSessionId) {
      this.router.navigate(['/upload-dataset']);
      return;
    }

    // Check if we can navigate to this step
    if (!this.sessionService.canNavigateToStep(2)) {
      this.router.navigate(['/upload-dataset']);
      return;
    }
  }

  ngAfterViewInit(): void {
    // Chart will be created after validation
  }

  nextTab(): void {
    if (this.selectedTabIndex < 2) {
      this.selectedTabIndex++;
    }
  }

  prevTab(): void {
    if (this.selectedTabIndex > 0) {
      this.selectedTabIndex--;
    }
  }

  onDateChange(): void {
    // Optional: Clear validation results when dates change
    this.isValidationSuccessful = false;
    this.validationMessage = '';
    this.validationResults = null;
  }

  canValidate(): boolean {
    return this.trainingPeriod.startDate !== null && 
           this.trainingPeriod.endDate !== null &&
           this.testingPeriod.startDate !== null && 
           this.testingPeriod.endDate !== null &&
           this.simulationPeriod.startDate !== null && 
           this.simulationPeriod.endDate !== null;
  }

  formatDateRange(period: DatePeriod): string {
    if (!period.startDate || !period.endDate) {
      return 'Not selected';
    }
    const startStr = period.startDate.toISOString().split('T')[0];
    const endStr = period.endDate.toISOString().split('T')[0];
    return `${startStr} to ${endStr}`;
  }

  validateDateRanges(): void {
    if (!this.canValidate()) {
      this.snackBar.open('Please select all date ranges before validation', 'Close', { duration: 5000 });
      return;
    }

    if (!this.currentSessionId) {
      this.snackBar.open('No active session. Please refresh the page.', 'Close', { duration: 5000 });
      return;
    }

    this.isValidating = true;
    this.isValidationSuccessful = false;
    this.validationMessage = '';

    const payload = {
      sessionId: this.currentSessionId,
      trainStart: this.trainingPeriod.startDate?.toISOString().split('T')[0],
      trainEnd: this.trainingPeriod.endDate?.toISOString().split('T')[0],
      testStart: this.testingPeriod.startDate?.toISOString().split('T')[0],
      testEnd: this.testingPeriod.endDate?.toISOString().split('T')[0],
      simulationStart: this.simulationPeriod.startDate?.toISOString().split('T')[0],
      simulationEnd: this.simulationPeriod.endDate?.toISOString().split('T')[0]
    };

    this.modelService.validateDateRanges(payload)
      .subscribe({
        next: (response) => {
          this.isValidating = false;
          const validation = response.validation;
          this.isValidationSuccessful = validation.valid;
          this.validationMessage = validation.message;
          this.validationResults = validation;
          
          if (validation.valid) {
            this.snackBar.open('Date ranges validated successfully!', 'Close', { duration: 3000 });
            
            // Refresh session info to update navigation state
            this.sessionService.loadSessionInfo(this.currentSessionId!).subscribe();
            
            // Create timeline chart after successful validation
            setTimeout(() => {
              this.createTimelineChart();
            }, 100);
          } else {
            this.snackBar.open(validation.message, 'Close', { duration: 5000 });
          }
        },
        error: (error) => {
          this.isValidating = false;
          this.isValidationSuccessful = false;
          this.validationMessage = 'Validation failed. Please try again.';
          console.error('Date range validation error:', error);
          this.snackBar.open('Validation failed. Please try again.', 'Close', { duration: 5000 });
        }
      });
  }

  proceedToModelTraining(): void {
    if (this.isValidationSuccessful) {
      this.router.navigate(['/model-training']);
    }
  }

  private createTimelineChart(): void {
    if (!this.timelineChartRef || !this.validationResults?.monthlyData) {
      return;
    }

    const canvas = this.timelineChartRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width = 800;
    const height = canvas.height = 400;
    const padding = 60;
    const chartWidth = width - 2 * padding;
    const chartHeight = height - 2 * padding;

    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    const monthlyData = this.validationResults.monthlyData;
    if (!monthlyData || monthlyData.length === 0) return;

    // Find max value for scaling
    const maxValue = Math.max(...monthlyData.map(d => 
      d.trainingCount + d.testingCount + d.simulationCount
    ));

    const barWidth = chartWidth / monthlyData.length * 0.8;
    const barSpacing = chartWidth / monthlyData.length;

    // Draw bars
    monthlyData.forEach((data, index) => {
      const x = padding + index * barSpacing + (barSpacing - barWidth) / 2;
      
      // Determine the period for this month and use corresponding color
      let color = '#4CAF50'; // Default to training green
      if (data.testingCount > 0 && data.trainingCount === 0) {
        color = '#FF9800'; // Testing orange
      } else if (data.simulationCount > 0 && data.trainingCount === 0 && data.testingCount === 0) {
        color = '#2196F3'; // Simulation blue
      }

      const totalCount = data.trainingCount + data.testingCount + data.simulationCount;
      const barHeight = (totalCount / maxValue) * chartHeight;
      const y = padding + chartHeight - barHeight;

      // Draw bar
      ctx.fillStyle = color;
      ctx.fillRect(x, y, barWidth, barHeight);

      // Draw month label
      ctx.fillStyle = '#333333';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.save();
      ctx.translate(x + barWidth / 2, height - padding + 20);
      ctx.rotate(-Math.PI / 4);
      ctx.fillText(data.month, 0, 0);
      ctx.restore();

      // Draw value on top of bar
      ctx.fillStyle = '#333333';
      ctx.textAlign = 'center';
      ctx.fillText(totalCount.toString(), x + barWidth / 2, y - 5);
    });

    // Draw axes
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padding, padding);
    ctx.lineTo(padding, height - padding);
    ctx.lineTo(width - padding, height - padding);
    ctx.stroke();

    // Draw legend
    const legendY = 30;
    
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(width - 200, legendY, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Training Period', width - 180, legendY + 12);

    ctx.fillStyle = '#FF9800';
    ctx.fillRect(width - 200, legendY + 25, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText('Testing Period', width - 180, legendY + 37);

    ctx.fillStyle = '#2196F3';
    ctx.fillRect(width - 200, legendY + 50, 15, 15);
    ctx.fillStyle = '#333333';
    ctx.fillText('Simulation Period', width - 180, legendY + 62);

    // Draw title
    ctx.font = 'bold 16px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Monthly Data Volume by Period', width / 2, 25);
  }
}
import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ModelService } from '../../services/model.service';
import { Chart, registerables } from 'chart.js';

// Register Chart.js components
Chart.register(...registerables);

@Component({
  selector: 'app-prediction',
  templateUrl: './prediction.component.html',
  styleUrls: ['./prediction.component.scss']
})
export class PredictionComponent implements OnInit, AfterViewInit {
  predictionForm: FormGroup;
  isLoading = false;
  predictionResults: any = null;
  modelDetails: any = null;
  simulationRunning = false;
  simulationProgress = 0;
  simulationInterval: any;
  simulationSpeed = 1000; // milliseconds between updates
  currentSimulationIndex = 0;
  simulationData: any[] = [];
  
  @ViewChild('predictionChart') predictionChartRef!: ElementRef;
  predictionChart!: Chart;
  
  constructor(
    private fb: FormBuilder,
    private router: Router,
    private snackBar: MatSnackBar,
    private modelService: ModelService
  ) {
    this.predictionForm = this.fb.group({
      simulationSpeed: ['medium', Validators.required],
      confidenceThreshold: [0.7, [Validators.required, Validators.min(0), Validators.max(1)]]
    });
  }

  ngOnInit(): void {
    // Check if model ID exists in local storage
    const modelId = localStorage.getItem('modelId');
    if (!modelId) {
      this.snackBar.open('Please train a model first', 'Close', { duration: 5000 });
      this.router.navigate(['/model-training']);
      return;
    }
    
    // Get model details
    this.isLoading = true;
    this.modelService.getModelDetails(modelId).subscribe({
      next: (details) => {
        this.modelDetails = details;
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error fetching model details:', error);
        this.snackBar.open('Error fetching model details', 'Close', { duration: 5000 });
        this.isLoading = false;
      }
    });
  }
  
  ngAfterViewInit(): void {
    // Chart will be initialized when simulation starts
  }

  onSimulationSpeedChange(): void {
    const speed = this.predictionForm.get('simulationSpeed')?.value;
    switch (speed) {
      case 'slow':
        this.simulationSpeed = 2000;
        break;
      case 'medium':
        this.simulationSpeed = 1000;
        break;
      case 'fast':
        this.simulationSpeed = 500;
        break;
      case 'realtime':
        this.simulationSpeed = 100;
        break;
    }
    
    // Update simulation interval if running
    if (this.simulationRunning) {
      this.pauseSimulation();
      this.resumeSimulation();
    }
  }

  startSimulation(): void {
    if (this.predictionForm.invalid) {
      return;
    }
    
    const modelId = localStorage.getItem('modelId');
    if (!modelId) {
      this.snackBar.open('No model found. Please train a model first.', 'Close', { duration: 5000 });
      return;
    }
    
    // Get date ranges from local storage
    const dateRanges = JSON.parse(localStorage.getItem('dateRanges') || '{}');
    if (!dateRanges.simulationStartDate || !dateRanges.simulationEndDate) {
      this.snackBar.open('Simulation date range not found. Please configure date ranges first.', 'Close', { duration: 5000 });
      return;
    }
    
    this.isLoading = true;
    this.simulationRunning = false;
    this.simulationProgress = 0;
    this.currentSimulationIndex = 0;
    this.simulationData = [];
    
    // Prepare prediction request
    const predictionRequest = {
      modelId: modelId,
      dateRange: {
        startDate: dateRanges.simulationStartDate,
        endDate: dateRanges.simulationEndDate
      },
      confidenceThreshold: this.predictionForm.get('confidenceThreshold')?.value
    };
    
    // Get prediction data
    this.modelService.runPrediction(modelId, predictionRequest).subscribe({
      next: (results) => {
        this.predictionResults = results;
        this.simulationData = results.predictions;
        this.isLoading = false;
        
        // Initialize chart
        this.initializeChart();
        
        // Start simulation
        this.simulationRunning = true;
        this.resumeSimulation();
      },
      error: (error) => {
        console.error('Error running prediction:', error);
        this.snackBar.open('Error running prediction simulation', 'Close', { duration: 5000 });
        this.isLoading = false;
      }
    });
  }

  pauseSimulation(): void {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
  }

  resumeSimulation(): void {
    if (!this.simulationRunning) {
      return;
    }
    
    this.simulationInterval = setInterval(() => {
      if (this.currentSimulationIndex >= this.simulationData.length) {
        // End of simulation
        this.pauseSimulation();
        this.simulationRunning = false;
        return;
      }
      
      // Update chart with new data point
      this.updateChartWithDataPoint(this.currentSimulationIndex);
      
      // Update progress
      this.simulationProgress = Math.round((this.currentSimulationIndex / this.simulationData.length) * 100);
      
      // Move to next data point
      this.currentSimulationIndex++;
    }, this.simulationSpeed);
  }

  resetSimulation(): void {
    this.pauseSimulation();
    this.simulationRunning = false;
    this.currentSimulationIndex = 0;
    this.simulationProgress = 0;
    
    // Reset chart
    if (this.predictionChart) {
      this.predictionChart.data.labels = [];
      this.predictionChart.data.datasets.forEach((dataset) => {
        dataset.data = [];
      });
      this.predictionChart.update();
    }
  }

  initializeChart(): void {
    if (this.predictionChart) {
      this.predictionChart.destroy();
    }
    
    if (!this.predictionChartRef?.nativeElement) {
      return;
    }
    
    const ctx = this.predictionChartRef.nativeElement.getContext('2d');
    
    this.predictionChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Actual Values',
            data: [],
            borderColor: 'rgba(54, 162, 235, 1)',
            backgroundColor: 'rgba(54, 162, 235, 0.2)',
            borderWidth: 2,
            pointRadius: 3,
            fill: false
          },
          {
            label: 'Predicted Values',
            data: [],
            borderColor: 'rgba(255, 99, 132, 1)',
            backgroundColor: 'rgba(255, 99, 132, 0.2)',
            borderWidth: 2,
            pointRadius: 3,
            fill: false
          },
          {
            label: 'Anomaly Threshold',
            data: [],
            borderColor: 'rgba(255, 206, 86, 1)',
            backgroundColor: 'rgba(255, 206, 86, 0.2)',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            title: {
              display: true,
              text: 'Time'
            }
          },
          y: {
            title: {
              display: true,
              text: 'Value'
            }
          }
        },
        plugins: {
          tooltip: {
            mode: 'index',
            intersect: false
          },
          legend: {
            position: 'top'
          }
        }
      }
    });
  }

  updateChartWithDataPoint(index: number): void {
    if (!this.predictionChart || !this.simulationData[index]) {
      return;
    }
    
    const dataPoint = this.simulationData[index];
    
    // Add label (timestamp)
    this.predictionChart.data.labels?.push(dataPoint.timestamp);
    
    // Add actual value
    this.predictionChart.data.datasets[0].data.push(dataPoint.actual_value);
    
    // Add predicted value
    this.predictionChart.data.datasets[1].data.push(dataPoint.predicted_value);
    
    // Add threshold line
    this.predictionChart.data.datasets[2].data.push(dataPoint.threshold);
    
    // Highlight anomalies by using Chart.js styling with 'any' type to bypass strict checking
    const dataset0 = this.predictionChart.data.datasets[0] as any;
    
    if (dataPoint.is_anomaly) {
      // Initialize arrays if needed
      if (!Array.isArray(dataset0.backgroundColor)) {
        dataset0.backgroundColor = new Array(dataset0.data.length - 1).fill('rgba(54, 162, 235, 0.2)');
      }
      if (!Array.isArray(dataset0.borderColor)) {
        dataset0.borderColor = new Array(dataset0.data.length - 1).fill('rgba(54, 162, 235, 1)');
      }
      
      // Add anomaly colors
      dataset0.backgroundColor.push('rgba(255, 99, 132, 0.2)');
      dataset0.borderColor.push('rgba(255, 99, 132, 1)');
    } else {
      // Normal point styling
      if (Array.isArray(dataset0.backgroundColor)) {
        dataset0.backgroundColor.push('rgba(54, 162, 235, 0.2)');
      }
      if (Array.isArray(dataset0.borderColor)) {
        dataset0.borderColor.push('rgba(54, 162, 235, 1)');
      }
    }
    
    // Limit the number of visible points for performance
    const maxVisiblePoints = 50;
    if ((this.predictionChart.data.labels?.length || 0) > maxVisiblePoints) {
      this.predictionChart.data.labels?.shift();
      this.predictionChart.data.datasets.forEach((dataset) => {
        dataset.data.shift();
        // TypeScript error fix: Use 'as any' to avoid type errors
        const datasetAny = dataset as any;
        if (datasetAny.pointBackgroundColor && Array.isArray(datasetAny.pointBackgroundColor)) {
          datasetAny.pointBackgroundColor.shift();
        }
        if (datasetAny.pointBorderColor && Array.isArray(datasetAny.pointBorderColor)) {
          datasetAny.pointBorderColor.shift();
        }
        if (datasetAny.pointRadius && Array.isArray(datasetAny.pointRadius)) {
          datasetAny.pointRadius.shift();
        }
      });
    }
    
    // Update chart
    this.predictionChart.update();
  }

  goBack(): void {
    this.router.navigate(['/model-training']);
  }
}
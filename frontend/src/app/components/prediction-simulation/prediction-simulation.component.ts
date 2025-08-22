import { Component, OnInit, OnDestroy } from '@angular/core';
import { ChartConfiguration, ChartData } from 'chart.js';
import { ModelService } from '../../services/model.service';
import { environment } from '../../../environments/environment';

interface SimulationRecord {
  synthetic_timestamp: string;
  prediction?: number;
  confidence?: number;
  [key: string]: any;
}

@Component({
  selector: 'app-prediction-simulation',
  templateUrl: './prediction-simulation.component.html',
  styleUrls: ['./prediction-simulation.component.scss']
})
export class PredictionSimulationComponent implements OnInit, OnDestroy {
  // Chart configuration
  public chartData: ChartConfiguration['data'] = {
    datasets: [
      {
        data: [],
        label: 'Quality Score',
        backgroundColor: 'rgba(0,123,255,0.2)',
        borderColor: 'rgba(0,123,255,1)',
        pointBackgroundColor: 'rgba(0,123,255,1)',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: 'rgba(0,123,255,1)',
        fill: false,
      },
      {
        data: [],
        label: 'Prediction',
        backgroundColor: 'rgba(220,53,69,0.2)',
        borderColor: 'rgba(220,53,69,1)',
        pointBackgroundColor: 'rgba(220,53,69,1)',
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: 'rgba(220,53,69,1)',
        fill: false,
      },
    ],
    labels: [],
  };

  public chartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    elements: {
      line: {
        tension: 0.4
      }
    },
    scales: {
      x: {},
      y: {
        min: 0
      }
    },
    plugins: {
      legend: { display: true },
      tooltip: { mode: 'index', intersect: false }
    }
  };

  // Simulation state
  isSimulating = false;
  simulationData: SimulationRecord[] = [];
  totalPredictions = 0;
  passCount = 0;
  failCount = 0;
  averageConfidence = 0;
  
  // Date range for simulation
  simStart: string = '';
  simEnd: string = '';
  
  // Chart update properties
  private eventSource?: EventSource;

  constructor(private modelService: ModelService) { }

  ngOnInit(): void {
    // Initialize with some default date range
    const now = new Date();
    const start = new Date(now.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago
    
    // Format for datetime-local input (YYYY-MM-DDTHH:MM)
    this.simStart = start.toISOString().slice(0, 16);
    this.simEnd = now.toISOString().slice(0, 16);
  }

  ngOnDestroy(): void {
    this.stopSimulation();
  }

  startSimulation(): void {
    if (!this.simStart || !this.simEnd) {
      console.error('Please set simulation date range');
      return;
    }

    this.isSimulating = true;
    this.resetSimulationData();
    
    // Use the non-streaming endpoint for now and simulate the streaming client-side
    const simulateRequest = {
      sim_start: this.simStart,
      sim_end: this.simEnd
    };
    
    this.modelService.runSimulation(simulateRequest).subscribe({
      next: (response: any) => {
        this.simulateWithDelay(response.data || []);
      },
      error: (error: any) => {
        console.error('Simulation error:', error);
        this.stopSimulation();
      }
    });

    console.log('Starting simulation...');
  }

  private simulateWithDelay(data: SimulationRecord[]): void {
    let index = 0;
    const interval = setInterval(() => {
      if (index >= data.length || !this.isSimulating) {
        clearInterval(interval);
        this.isSimulating = false;
        return;
      }
      
      const record = data[index];
      this.processSimulationRecord(record);
      index++;
    }, 1000); // 1 second delay between records
  }

  stopSimulation(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = undefined;
    }
    this.isSimulating = false;
    console.log('Simulation stopped');
  }

  private resetSimulationData(): void {
    this.simulationData = [];
    this.totalPredictions = 0;
    this.passCount = 0;
    this.failCount = 0;
    this.averageConfidence = 0;
    
    // Reset chart data
    this.chartData.datasets[0].data = [];
    this.chartData.datasets[1].data = [];
    this.chartData.labels = [];
  }

  private processSimulationRecord(record: SimulationRecord): void {
    // Make prediction using the model service
    this.modelService.runPrediction('default', record).subscribe({
      next: (prediction: any) => {
        record.prediction = prediction.prediction;
        record.confidence = prediction.confidence;
        
        this.simulationData.push(record);
        this.updateStatistics(record);
        this.updateCharts(record);
      },
      error: (error: any) => {
        console.error('Prediction error:', error);
        // Still add record without prediction
        this.simulationData.push(record);
      }
    });
  }

  private updateStatistics(record: SimulationRecord): void {
    this.totalPredictions++;
    
    if (record.prediction === 1) {
      this.passCount++;
    } else {
      this.failCount++;
    }
    
    if (record.confidence !== undefined) {
      // Calculate running average
      const totalConfidence = (this.averageConfidence * (this.totalPredictions - 1)) + record.confidence;
      this.averageConfidence = totalConfidence / this.totalPredictions;
    }
  }

  private updateCharts(record: SimulationRecord): void {
    const timestamp = new Date(record.synthetic_timestamp).toLocaleTimeString();
    
    // Update line chart
    this.chartData.labels?.push(timestamp);
    
    // Add quality score (confidence * 100)
    const qualityScore = (record.confidence || 0) * 100;
    (this.chartData.datasets[0].data as number[]).push(qualityScore);
    
    // Add prediction value (0 or 1 mapped to 0-100 scale)
    const predictionScore = (record.prediction || 0) * 100;
    (this.chartData.datasets[1].data as number[]).push(predictionScore);
    
    // Keep only last 20 points for readability
    if (this.chartData.labels && this.chartData.labels.length > 20) {
      this.chartData.labels.shift();
      (this.chartData.datasets[0].data as number[]).shift();
      (this.chartData.datasets[1].data as number[]).shift();
    }
  }
}
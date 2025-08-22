using System.ComponentModel.DataAnnotations;

namespace IntelliInspect.Backend.Models
{
    public class WorkflowSession
    {
        public string SessionId { get; set; } = Guid.NewGuid().ToString();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime LastAccessedAt { get; set; } = DateTime.UtcNow;
        public WorkflowStep CurrentStep { get; set; } = WorkflowStep.UploadDataset;
        public Dictionary<string, object> Data { get; set; } = new();
        
        // Dataset information
        public string? UploadedFileName { get; set; }
        public string? DatasetFilePath { get; set; }
        public DatasetMetadata? Metadata { get; set; }
        
        // Date ranges
        public DateRangeSelection? DateRanges { get; set; }
        
        // Model training results
        public ModelTrainingResults? TrainingResults { get; set; }
        
        // Simulation state
        public SimulationState? Simulation { get; set; }
    }

    public enum WorkflowStep
    {
        UploadDataset = 1,
        DateRanges = 2,
        ModelTraining = 3,
        Simulation = 4
    }

    public class DatasetMetadata
    {
        public string FileName { get; set; } = "";
        public int TotalRecords { get; set; }
        public int TotalColumns { get; set; }
        public double PassRate { get; set; }
        public string DateRangeStart { get; set; } = "";
        public string DateRangeEnd { get; set; } = "";
    }

    public class DateRangeSelection
    {
        public string TrainStart { get; set; } = "";
        public string TrainEnd { get; set; } = "";
        public string TestStart { get; set; } = "";
        public string TestEnd { get; set; } = "";
        public string SimulationStart { get; set; } = "";
        public string SimulationEnd { get; set; } = "";
        public bool IsValidated { get; set; } = false;
    }

    public class ModelTrainingResults
    {
        public double Accuracy { get; set; }
        public double Precision { get; set; }
        public double Recall { get; set; }
        public double F1Score { get; set; }
        public string ModelPath { get; set; } = "";
        public DateTime TrainedAt { get; set; } = DateTime.UtcNow;
    }

    public class SimulationState
    {
        public bool IsRunning { get; set; } = false;
        public int Progress { get; set; } = 0;
        public List<PredictionResult> Results { get; set; } = new();
        public DateTime? StartedAt { get; set; }
        public DateTime? CompletedAt { get; set; }
    }

    public class PredictionResult
    {
        public DateTime Timestamp { get; set; }
        public double Prediction { get; set; }
        public double Confidence { get; set; }
    }
}

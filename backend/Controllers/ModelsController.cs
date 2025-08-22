using Microsoft.AspNetCore.Mvc;
using IntelliInspect.Backend.Services;
using IntelliInspect.Backend.Models;
using Newtonsoft.Json;

[ApiController]
[Route("api/model")]
public class ModelsController : ControllerBase
{
    private readonly IHttpClientFactory _httpFactory;
    private readonly ISessionService _sessionService;

    public ModelsController(IHttpClientFactory httpFactory, ISessionService sessionService)
    {
        _httpFactory = httpFactory;
        _sessionService = sessionService;
    }

    [HttpPost("train")]
    public async Task<IActionResult> Train([FromBody] TrainRequest req)
    {
        if (string.IsNullOrEmpty(req.SessionId))
            return BadRequest("Session ID is required");

        var session = _sessionService.GetSession(req.SessionId);
        if (session == null)
            return NotFound("Session not found or expired");

        if (session.DateRanges?.IsValidated != true)
            return BadRequest("Date ranges must be validated before training");

        var client = _httpFactory.CreateClient("ml");
        var payload = new
        {
            train_start = req.TrainStart,
            train_end = req.TrainEnd,
            test_start = req.TestStart,
            test_end = req.TestEnd
        };

        var resp = await client.PostAsJsonAsync("/train-model", payload);
        if (!resp.IsSuccessStatusCode)
        {
            return StatusCode((int)resp.StatusCode, "Model training failed");
        }

        var responseBody = await resp.Content.ReadAsStringAsync();
        var trainingResult = JsonConvert.DeserializeObject<dynamic>(responseBody);

        // Update session with training results
        _sessionService.UpdateSession(req.SessionId, session =>
        {
            session.TrainingResults = new ModelTrainingResults
            {
                Accuracy = trainingResult?.accuracy ?? 0.0,
                Precision = trainingResult?.precision ?? 0.0,
                Recall = trainingResult?.recall ?? 0.0,
                F1Score = trainingResult?.f1_score ?? 0.0,
                ModelPath = trainingResult?.model_path ?? "",
                TrainedAt = DateTime.UtcNow
            };
            session.CurrentStep = WorkflowStep.Simulation;
        });

        return Ok(new
        {
            sessionId = req.SessionId,
            results = session.TrainingResults,
            nextStep = "simulation",
            rawResponse = trainingResult
        });
    }

    [HttpPost("validate-date-ranges")]
    public async Task<IActionResult> ValidateDateRanges([FromBody] DateRangeValidationRequest req)
    {
        var client = _httpFactory.CreateClient("ml");
        var payload = new
        {
            train_start = req.TrainingPeriod.StartDate,
            train_end = req.TrainingPeriod.EndDate,
            test_start = req.TestingPeriod.StartDate,
            test_end = req.TestingPeriod.EndDate,
            sim_start = req.SimulationPeriod.StartDate,
            sim_end = req.SimulationPeriod.EndDate
        };

        var resp = await client.PostAsJsonAsync("/validate-date-ranges", payload);
        var body = await resp.Content.ReadAsStringAsync();
        return Content(body, resp.Content.Headers.ContentType?.ToString() ?? "application/json");
    }

    [HttpPost("simulate")]
    public async Task<IActionResult> Simulate([FromBody] SimRequest req)
    {
        if (string.IsNullOrEmpty(req.SessionId))
            return BadRequest("Session ID is required");

        var session = _sessionService.GetSession(req.SessionId);
        if (session == null)
            return NotFound("Session not found or expired");

        if (session.TrainingResults == null)
            return BadRequest("Model must be trained before simulation");

        // Initialize or update simulation state
        _sessionService.UpdateSession(req.SessionId, session =>
        {
            if (session.Simulation == null)
                session.Simulation = new SimulationState();
                
            session.Simulation.IsRunning = true;
            session.Simulation.Progress = 0;
            session.Simulation.StartedAt = DateTime.UtcNow;
            session.Simulation.CompletedAt = null;
            session.Simulation.Results.Clear();
        });

        var client = _httpFactory.CreateClient("ml");
        var payload = new
        {
            sim_start = req.SimStart,
            sim_end = req.SimEnd
        };

        var resp = await client.PostAsJsonAsync("/simulate", payload);
        var responseBody = await resp.Content.ReadAsStringAsync();

        if (resp.IsSuccessStatusCode)
        {
            var simulationResult = JsonConvert.DeserializeObject<dynamic>(responseBody);

            // Update session with simulation completion
            _sessionService.UpdateSession(req.SessionId, session =>
            {
                if (session.Simulation != null)
                {
                    session.Simulation.IsRunning = false;
                    session.Simulation.Progress = 100;
                    session.Simulation.CompletedAt = DateTime.UtcNow;
                }
            });

            return Ok(new
            {
                sessionId = req.SessionId,
                simulation = simulationResult,
                status = "completed"
            });
        }

        // Update session with simulation failure
        _sessionService.UpdateSession(req.SessionId, session =>
        {
            if (session.Simulation != null)
            {
                session.Simulation.IsRunning = false;
            }
        });

        return StatusCode((int)resp.StatusCode, responseBody);
    }

    [HttpPost("predict")]
    public async Task<IActionResult> Predict([FromBody] object payload)
    {
        var client = _httpFactory.CreateClient("ml");
        var resp = await client.PostAsJsonAsync("/predict", payload);
        var body = await resp.Content.ReadAsStringAsync();
        return Content(body, resp.Content.Headers.ContentType?.ToString() ?? "application/json");
    }

    [HttpGet("list")]
    public IActionResult ListModels()
    {
        // Read model files from mounted models directory (in backend container it's /app/models via docker-compose)
        var modelsDir = "/app/models";
        if (!Directory.Exists(modelsDir))
            return Ok(new string[0]);

        var files = Directory.GetFiles(modelsDir)
            .Select(f => new {
                id = Path.GetFileName(f),
                path = f,
                size = new FileInfo(f).Length
            });

        return Ok(files);
    }

    [HttpGet("{modelId}")]
    public IActionResult GetModel(string modelId)
    {
        var modelsDir = "/app/models";
        var filePath = Path.Combine(modelsDir, modelId);
        if (!System.IO.File.Exists(filePath))
            return NotFound();

        return PhysicalFile(filePath, "application/octet-stream", modelId);
    }

    [HttpDelete("{modelId}")]
    public IActionResult DeleteModel(string modelId)
    {
        var modelsDir = "/app/models";
        var filePath = Path.Combine(modelsDir, modelId);
        if (!System.IO.File.Exists(filePath))
            return NotFound();

        System.IO.File.Delete(filePath);
        return NoContent();
    }

    [HttpPost("{modelId}/predict")]
    public async Task<IActionResult> PredictWithModel(string modelId, [FromBody] object payload)
    {
        // Forward to ml-service predict endpoint; modelId is currently ignored by ml-service but kept for compatibility
        var client = _httpFactory.CreateClient("ml");
        var resp = await client.PostAsJsonAsync("/predict", payload);
        var body = await resp.Content.ReadAsStringAsync();
        return Content(body, resp.Content.Headers.ContentType?.ToString() ?? "application/json");
    }

    [HttpGet("simulate-stream")]
    public async Task<IActionResult> SimulateStream(string simStart, string simEnd)
    {
        var client = _httpFactory.CreateClient("ml");
        var url = $"/simulate-stream?sim_start={Uri.EscapeDataString(simStart)}&sim_end={Uri.EscapeDataString(simEnd)}";
        
        try 
        {
            var response = await client.GetAsync(url, HttpCompletionOption.ResponseHeadersRead);
            var stream = await response.Content.ReadAsStreamAsync();
            
            return new FileStreamResult(stream, "text/plain");
        }
        catch (Exception ex)
        {
            return BadRequest($"Error streaming simulation: {ex.Message}");
        }
    }
}

public class TrainRequest
{
    public string SessionId { get; set; } = string.Empty;
    public string TrainStart { get; set; } = string.Empty;
    public string TrainEnd { get; set; } = string.Empty;
    public string TestStart { get; set; } = string.Empty;
    public string TestEnd { get; set; } = string.Empty;
}

public class SimRequest
{
    public string SessionId { get; set; } = string.Empty;
    public string SimStart { get; set; } = string.Empty;
    public string SimEnd { get; set; } = string.Empty;
}

public class DateRangeValidationRequest
{
    public DatePeriod TrainingPeriod { get; set; } = new();
    public DatePeriod TestingPeriod { get; set; } = new();
    public DatePeriod SimulationPeriod { get; set; } = new();
}

public class DatePeriod
{
    public string StartDate { get; set; } = string.Empty;
    public string EndDate { get; set; } = string.Empty;
}

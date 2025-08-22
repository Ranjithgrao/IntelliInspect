using Microsoft.AspNetCore.Mvc;
using System.Net.Http.Headers;
using IntelliInspect.Backend.Services;
using IntelliInspect.Backend.Models;
using Newtonsoft.Json;

[ApiController]
[Route("api/datasets")]
public class DatasetsController : ControllerBase
{
    private readonly IHttpClientFactory _httpFactory;
    private readonly ISessionService _sessionService;
    private readonly string _dataDir = "/app/data";

    public DatasetsController(IHttpClientFactory httpFactory, ISessionService sessionService)
    {
        _httpFactory = httpFactory;
        _sessionService = sessionService;
        Directory.CreateDirectory(_dataDir);
    }

    [HttpPost("/api/datasets/upload")]
    public async Task<IActionResult> Upload(IFormFile file, [FromQuery] string sessionId)
    {
        if (string.IsNullOrEmpty(sessionId))
            return BadRequest("Session ID is required");

        var session = _sessionService.GetSession(sessionId);
        if (session == null)
            return NotFound("Session not found or expired");

        if (file == null || file.Length == 0)
            return BadRequest("No file uploaded");

        // Create session-specific directory
        var sessionDataDir = Path.Combine(_dataDir, sessionId);
        Directory.CreateDirectory(sessionDataDir);

        var filePath = Path.Combine(sessionDataDir, file.FileName);
        using (var stream = System.IO.File.Create(filePath))
        {
            await file.CopyToAsync(stream);
        }

        // Forward to ML service
        var client = _httpFactory.CreateClient("ml");
        using var form = new MultipartFormDataContent();
        using var fs = System.IO.File.OpenRead(filePath);
        var fileContent = new StreamContent(fs);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(file.ContentType ?? "text/csv");
        form.Add(fileContent, "file", file.FileName);
        form.Add(new StringContent(sessionId), "sessionId");

        var resp = await client.PostAsync("/upload", form);
        if (!resp.IsSuccessStatusCode)
        {
            return StatusCode((int)resp.StatusCode, "Failed to process file");
        }

        var responseBody = await resp.Content.ReadAsStringAsync();
        var mlResponse = JsonConvert.DeserializeObject<dynamic>(responseBody);

        // Update session with dataset information
        _sessionService.UpdateSession(sessionId, session =>
        {
            session.UploadedFileName = file.FileName;
            session.DatasetFilePath = filePath;
            session.Metadata = new DatasetMetadata
            {
                FileName = file.FileName,
                TotalRecords = mlResponse?.total_records ?? 0,
                TotalColumns = mlResponse?.total_columns ?? 0,
                PassRate = mlResponse?.pass_rate ?? 0.0,
                DateRangeStart = mlResponse?.date_range?.start ?? "",
                DateRangeEnd = mlResponse?.date_range?.end ?? ""
            };
            session.CurrentStep = WorkflowStep.DateRanges;
        });

        return Ok(new
        {
            sessionId,
            metadata = session.Metadata,
            message = "File uploaded and processed successfully",
            nextStep = "date-ranges"
        });
    }

    [HttpGet("{sessionId}/metadata")]
    public IActionResult GetMetadata(string sessionId)
    {
        var session = _sessionService.GetSession(sessionId);
        if (session == null)
            return NotFound("Session not found or expired");

        if (session.Metadata == null)
            return NotFound("No dataset uploaded in this session");

        return Ok(session.Metadata);
    }

    [HttpPost("/api/validate-date-ranges")]
    public async Task<IActionResult> ValidateDateRanges([FromBody] ValidateDateRangeRequest request)
    {
        if (string.IsNullOrEmpty(request.SessionId))
            return BadRequest("Session ID is required");

        var session = _sessionService.GetSession(request.SessionId);
        if (session == null)
            return NotFound("Session not found or expired");

        if (session.Metadata == null)
            return BadRequest("No dataset uploaded in this session");

        try
        {
            // Forward to ML service for validation and data analysis
            var client = _httpFactory.CreateClient("ml");
            var mlRequest = new
            {
                sessionId = request.SessionId,
                train_start = request.TrainStart,
                train_end = request.TrainEnd,
                test_start = request.TestStart,
                test_end = request.TestEnd,
                sim_start = request.SimulationStart,
                sim_end = request.SimulationEnd
            };

            var response = await client.PostAsJsonAsync("/validate-date-ranges", mlRequest);
            
            if (response.IsSuccessStatusCode)
            {
                var result = await response.Content.ReadAsStringAsync();
                var validationResult = JsonConvert.DeserializeObject<dynamic>(result);

                // Update session with validated date ranges
                _sessionService.UpdateSession(request.SessionId, session =>
                {
                    session.DateRanges = new DateRangeSelection
                    {
                        TrainStart = request.TrainStart,
                        TrainEnd = request.TrainEnd,
                        TestStart = request.TestStart,
                        TestEnd = request.TestEnd,
                        SimulationStart = request.SimulationStart,
                        SimulationEnd = request.SimulationEnd,
                        IsValidated = validationResult?.valid == true
                    };
                    
                    if (session.DateRanges.IsValidated)
                    {
                        session.CurrentStep = WorkflowStep.ModelTraining;
                    }
                });

                return Ok(new
                {
                    sessionId = request.SessionId,
                    validation = validationResult,
                    nextStep = session.DateRanges?.IsValidated == true ? "model-training" : null
                });
            }
            
            return StatusCode((int)response.StatusCode, "Validation failed");
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { error = "Internal server error", details = ex.Message });
        }
    }

    public class ValidateDateRangeRequest
    {
        public string SessionId { get; set; } = "";
        public string TrainStart { get; set; } = "";
        public string TrainEnd { get; set; } = "";
        public string TestStart { get; set; } = "";
        public string TestEnd { get; set; } = "";
        public string SimulationStart { get; set; } = "";
        public string SimulationEnd { get; set; } = "";
    }
}

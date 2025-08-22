using Microsoft.AspNetCore.Mvc;
using IntelliInspect.Backend.Services;
using IntelliInspect.Backend.Models;

[ApiController]
[Route("api/sessions")]
public class SessionController : ControllerBase
{
    private readonly ISessionService _sessionService;

    public SessionController(ISessionService sessionService)
    {
        _sessionService = sessionService;
    }

    [HttpPost("create")]
    public IActionResult CreateSession()
    {
        var sessionId = _sessionService.CreateSession();
        return Ok(new { sessionId, message = "Session created successfully" });
    }

    [HttpGet("{sessionId}")]
    public IActionResult GetSession(string sessionId)
    {
        var session = _sessionService.GetSession(sessionId);
        if (session == null)
        {
            return NotFound(new { error = "Session not found or expired" });
        }

        return Ok(new
        {
            sessionId = session.SessionId,
            currentStep = session.CurrentStep,
            createdAt = session.CreatedAt,
            lastAccessedAt = session.LastAccessedAt,
            hasDataset = session.Metadata != null,
            hasDateRanges = session.DateRanges?.IsValidated == true,
            hasTrainingResults = session.TrainingResults != null,
            simulationState = session.Simulation?.IsRunning == true ? "running" : 
                             session.Simulation?.CompletedAt != null ? "completed" : "not_started"
        });
    }

    [HttpPost("{sessionId}/reset")]
    public IActionResult ResetSession(string sessionId)
    {
        var success = _sessionService.UpdateSession(sessionId, session =>
        {
            session.CurrentStep = WorkflowStep.UploadDataset;
            session.UploadedFileName = null;
            session.DatasetFilePath = null;
            session.Metadata = null;
            session.DateRanges = null;
            session.TrainingResults = null;
            session.Simulation = null;
            session.Data.Clear();
        });

        if (!success)
        {
            return NotFound(new { error = "Session not found or expired" });
        }

        return Ok(new { message = "Session reset successfully" });
    }

    [HttpDelete("{sessionId}")]
    public IActionResult DeleteSession(string sessionId)
    {
        var success = _sessionService.DeleteSession(sessionId);
        if (!success)
        {
            return NotFound(new { error = "Session not found" });
        }

        return Ok(new { message = "Session deleted successfully" });
    }

    [HttpPost("cleanup")]
    public IActionResult CleanupExpiredSessions()
    {
        _sessionService.CleanupExpiredSessions();
        return Ok(new { message = "Expired sessions cleaned up" });
    }
}

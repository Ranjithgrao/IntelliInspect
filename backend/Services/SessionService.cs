using IntelliInspect.Backend.Models;
using System.Collections.Concurrent;

namespace IntelliInspect.Backend.Services
{
    public interface ISessionService
    {
        string CreateSession();
        WorkflowSession? GetSession(string sessionId);
        bool UpdateSession(string sessionId, Action<WorkflowSession> updateAction);
        bool DeleteSession(string sessionId);
        void CleanupExpiredSessions();
    }

    public class SessionService : ISessionService
    {
        private readonly ConcurrentDictionary<string, WorkflowSession> _sessions = new();
        private readonly TimeSpan _sessionTimeout = TimeSpan.FromHours(24); // 24 hour timeout

        public string CreateSession()
        {
            var session = new WorkflowSession();
            _sessions[session.SessionId] = session;
            return session.SessionId;
        }

        public WorkflowSession? GetSession(string sessionId)
        {
            if (_sessions.TryGetValue(sessionId, out var session))
            {
                if (DateTime.UtcNow - session.LastAccessedAt > _sessionTimeout)
                {
                    _sessions.TryRemove(sessionId, out _);
                    return null;
                }

                session.LastAccessedAt = DateTime.UtcNow;
                return session;
            }

            return null;
        }

        public bool UpdateSession(string sessionId, Action<WorkflowSession> updateAction)
        {
            var session = GetSession(sessionId);
            if (session == null) return false;

            updateAction(session);
            session.LastAccessedAt = DateTime.UtcNow;
            return true;
        }

        public bool DeleteSession(string sessionId)
        {
            return _sessions.TryRemove(sessionId, out _);
        }

        public void CleanupExpiredSessions()
        {
            var expiredSessions = _sessions
                .Where(kvp => DateTime.UtcNow - kvp.Value.LastAccessedAt > _sessionTimeout)
                .Select(kvp => kvp.Key)
                .ToList();

            foreach (var sessionId in expiredSessions)
            {
                _sessions.TryRemove(sessionId, out _);
            }
        }
    }
}

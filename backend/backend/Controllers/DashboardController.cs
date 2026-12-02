using backend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public sealed record DepartmentStatDto(string Department, int Count);
public sealed record RecentEmployeeDto(int Id, string FirstName, string LastName, string Position, string Department, DateOnly HireDate);
public sealed record UpcomingLeaveDto(int Id, string EmployeeName, DateOnly StartDate, DateOnly EndDate, string Status);
public sealed record DashboardDto(int TotalEmployees, int ActiveEmployees, int TotalTeams, int PendingLeaveRequests, int EmployeesOnLeaveToday, IReadOnlyList<DepartmentStatDto> Departments, IReadOnlyList<RecentEmployeeDto> RecentEmployees, IReadOnlyList<UpcomingLeaveDto> UpcomingLeaves);

[ApiController]
[Route("api/dashboard")]
public sealed class DashboardController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DashboardDto>> Get(CancellationToken cancellationToken)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var totalEmployees = await db.Employees.CountAsync(cancellationToken);
        var activeEmployees = await db.Employees.CountAsync(employee => employee.Status == "Actif", cancellationToken);
        var totalTeams = await db.Teams.CountAsync(cancellationToken);
        var pendingLeaves = await db.LeaveRequests.CountAsync(request => request.Status == "En attente", cancellationToken);
        var onLeaveToday = await db.LeaveRequests.CountAsync(request => request.Status == "Approuvée" && request.StartDate <= today && request.EndDate >= today, cancellationToken);
        var departmentGroups = await db.Employees.AsNoTracking()
            .GroupBy(employee => employee.Department)
            .Select(group => new { Department = group.Key, Count = group.Count() })
            .OrderByDescending(group => group.Count)
            .ToListAsync(cancellationToken);
        var departments = departmentGroups.Select(group => new DepartmentStatDto(group.Department, group.Count)).ToList();
        var recent = await db.Employees.AsNoTracking()
            .OrderByDescending(employee => employee.HireDate)
            .Take(5)
            .Select(employee => new RecentEmployeeDto(employee.Id, employee.FirstName, employee.LastName, employee.Position, employee.Department, employee.HireDate))
            .ToListAsync(cancellationToken);
        var upcoming = await db.LeaveRequests.AsNoTracking()
            .Where(request => request.Status == "En attente" || request.Status == "Approuvée")
            .Where(request => request.EndDate >= today)
            .OrderBy(request => request.StartDate)
            .Take(5)
            .Select(request => new UpcomingLeaveDto(request.Id, request.Employee!.FirstName + " " + request.Employee.LastName, request.StartDate, request.EndDate, request.Status))
            .ToListAsync(cancellationToken);

        return Ok(new DashboardDto(totalEmployees, activeEmployees, totalTeams, pendingLeaves, onLeaveToday, departments, recent, upcoming));
    }
}

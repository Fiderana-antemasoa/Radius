using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public sealed record LeaveEmployeeDto(int Id, string FirstName, string LastName, string Department, string Position);
public sealed record LeaveRequestDto(int Id, int EmployeeId, LeaveEmployeeDto Employee, DateOnly StartDate, DateOnly EndDate, string Reason, string Status, DateTime CreatedAt);
public sealed record LeaveRequestInput(int EmployeeId, DateOnly StartDate, DateOnly EndDate, string Reason);
public sealed record LeaveStatusInput(string Status);

[ApiController]
[Route("api/leave-requests")]
public sealed class LeaveRequestsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<LeaveRequestDto>>> GetAll(CancellationToken cancellationToken)
    {
        var requests = await db.LeaveRequests.AsNoTracking()
            .Include(request => request.Employee)
            .OrderByDescending(request => request.CreatedAt)
            .ToListAsync(cancellationToken);
        return Ok(requests.Select(ToDto).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<LeaveRequestDto>> Create(LeaveRequestInput input, CancellationToken cancellationToken)
    {
        if (input.StartDate == default || input.EndDate < input.StartDate)
            return BadRequest(new ProblemDetails { Title = "La période de congé est invalide." });
        if (input.Reason is null || input.Reason.Trim().Length is 0 or > 500)
            return BadRequest(new ProblemDetails { Title = "Le motif est obligatoire (500 caractères maximum)." });

        var employee = await db.Employees.FindAsync([input.EmployeeId], cancellationToken);
        if (employee is null) return BadRequest(new ProblemDetails { Title = "L’employé sélectionné est introuvable." });

        var overlaps = await db.LeaveRequests.AnyAsync(request =>
            request.EmployeeId == input.EmployeeId &&
            (request.Status == "En attente" || request.Status == "Approuvée") &&
            request.StartDate <= input.EndDate && request.EndDate >= input.StartDate,
            cancellationToken);
        if (overlaps) return Conflict(new ProblemDetails { Title = "Une demande en attente ou approuvée existe déjà sur cette période." });

        var request = new LeaveRequest
        {
            EmployeeId = input.EmployeeId,
            StartDate = input.StartDate,
            EndDate = input.EndDate,
            Reason = input.Reason.Trim(),
            Status = "En attente"
        };
        db.LeaveRequests.Add(request);
        await db.SaveChangesAsync(cancellationToken);
        request.Employee = employee;
        return Created($"/api/leave-requests/{request.Id}", ToDto(request));
    }

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateStatus(int id, LeaveStatusInput input, CancellationToken cancellationToken)
    {
        if (input.Status is not ("Approuvée" or "Refusée"))
            return BadRequest(new ProblemDetails { Title = "Le statut doit être Approuvée ou Refusée." });
        var request = await db.LeaveRequests.FindAsync([id], cancellationToken);
        if (request is null) return NotFound();
        if (request.Status != "En attente")
            return Conflict(new ProblemDetails { Title = "Cette demande a déjà été traitée." });

        request.Status = input.Status;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var request = await db.LeaveRequests.FindAsync([id], cancellationToken);
        if (request is null) return NotFound();
        if (request.Status != "En attente")
            return Conflict(new ProblemDetails { Title = "Seules les demandes en attente peuvent être annulées." });
        db.LeaveRequests.Remove(request);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private static LeaveRequestDto ToDto(LeaveRequest request) => new(
        request.Id,
        request.EmployeeId,
        new LeaveEmployeeDto(request.Employee!.Id, request.Employee.FirstName, request.Employee.LastName, request.Employee.Department, request.Employee.Position),
        request.StartDate,
        request.EndDate,
        request.Reason,
        request.Status,
        request.CreatedAt);
}

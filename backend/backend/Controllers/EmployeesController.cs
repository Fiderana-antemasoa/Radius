using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class EmployeesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Employee>>> GetAll(CancellationToken cancellationToken)
    {
        var employees = await db.Employees.AsNoTracking()
            .OrderBy(employee => employee.LastName)
            .ThenBy(employee => employee.FirstName)
            .ToListAsync(cancellationToken);
        return Ok(employees);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Employee>> GetById(int id, CancellationToken cancellationToken)
    {
        var employee = await db.Employees.FindAsync([id], cancellationToken);
        return employee is null ? NotFound() : Ok(employee);
    }

    [HttpPost]
    public async Task<ActionResult<Employee>> Create(Employee employee, CancellationToken cancellationToken)
    {
        Normalize(employee);
        if (await EmailExists(employee.Email, null, cancellationToken))
            return Conflict(new ProblemDetails { Title = "Cette adresse e-mail est déjà utilisée." });

        db.Employees.Add(employee);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = employee.Id }, employee);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, Employee input, CancellationToken cancellationToken)
    {
        var employee = await db.Employees.FindAsync([id], cancellationToken);
        if (employee is null) return NotFound();

        Normalize(input);
        if (await EmailExists(input.Email, id, cancellationToken))
            return Conflict(new ProblemDetails { Title = "Cette adresse e-mail est déjà utilisée." });

        employee.FirstName = input.FirstName;
        employee.LastName = input.LastName;
        employee.Email = input.Email;
        employee.Phone = input.Phone;
        employee.Department = input.Department;
        employee.Position = input.Position;
        employee.HireDate = input.HireDate;
        employee.Status = input.Status;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var employee = await db.Employees.FindAsync([id], cancellationToken);
        if (employee is null) return NotFound();

        db.Employees.Remove(employee);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private Task<bool> EmailExists(string email, int? excludedId, CancellationToken cancellationToken) =>
        db.Employees.AnyAsync(employee => employee.Email == email && employee.Id != excludedId, cancellationToken);

    private static void Normalize(Employee employee)
    {
        employee.FirstName = employee.FirstName.Trim();
        employee.LastName = employee.LastName.Trim();
        employee.Email = employee.Email.Trim().ToLowerInvariant();
        employee.Phone = employee.Phone.Trim();
        employee.Department = employee.Department.Trim();
        employee.Position = employee.Position.Trim();
    }
}

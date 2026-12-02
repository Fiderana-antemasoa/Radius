using backend.Data;
using backend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers;

public sealed record TeamMemberDto(int Id, string FirstName, string LastName, string Position);
public sealed record TeamDto(int Id, string Name, string Description, DateTime CreatedAt, IReadOnlyList<TeamMemberDto> Members);
public sealed record TeamInput(string Name, string Description, int[] MemberIds);

[ApiController]
[Route("api/[controller]")]
public sealed class TeamsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<TeamDto>>> GetAll(CancellationToken cancellationToken)
    {
        var teams = await db.Teams.AsNoTracking()
            .Include(team => team.Employees)
            .OrderBy(team => team.Name)
            .ToListAsync(cancellationToken);
        return Ok(teams.Select(ToDto).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<TeamDto>> Create(TeamInput input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > 100)
            return BadRequest(new ProblemDetails { Title = "Le nom de l’équipe est obligatoire (100 caractères maximum)." });
        if (await db.Teams.AnyAsync(team => team.Name.ToLower() == name.ToLower(), cancellationToken))
            return Conflict(new ProblemDetails { Title = "Une équipe porte déjà ce nom." });

        var employees = await FindMembers(input.MemberIds, cancellationToken);
        if (employees is null) return BadRequest(new ProblemDetails { Title = "Un ou plusieurs employés sélectionnés sont introuvables." });

        var team = new Team { Name = name, Description = input.Description?.Trim() ?? string.Empty, Employees = employees };
        db.Teams.Add(team);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetAll), new { id = team.Id }, ToDto(team));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, TeamInput input, CancellationToken cancellationToken)
    {
        var team = await db.Teams.Include(item => item.Employees).FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (team is null) return NotFound();
        var name = input.Name?.Trim() ?? string.Empty;
        if (name.Length is 0 or > 100)
            return BadRequest(new ProblemDetails { Title = "Le nom de l’équipe est obligatoire (100 caractères maximum)." });
        if (await db.Teams.AnyAsync(item => item.Id != id && item.Name.ToLower() == name.ToLower(), cancellationToken))
            return Conflict(new ProblemDetails { Title = "Une équipe porte déjà ce nom." });

        var memberIds = input.MemberIds.Distinct().ToArray();
        var people = await db.Employees.Where(employee => employee.TeamId == id || memberIds.Contains(employee.Id)).ToListAsync(cancellationToken);
        if (people.Count(employee => memberIds.Contains(employee.Id)) != memberIds.Length)
            return BadRequest(new ProblemDetails { Title = "Un ou plusieurs employés sélectionnés sont introuvables." });

        team.Name = name;
        team.Description = input.Description?.Trim() ?? string.Empty;
        foreach (var person in people)
            person.TeamId = memberIds.Contains(person.Id) ? id : null;
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var team = await db.Teams.FindAsync([id], cancellationToken);
        if (team is null) return NotFound();
        db.Teams.Remove(team);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private async Task<List<Employee>?> FindMembers(int[] ids, CancellationToken cancellationToken)
    {
        var uniqueIds = ids.Distinct().ToArray();
        var employees = await db.Employees.Where(employee => uniqueIds.Contains(employee.Id)).ToListAsync(cancellationToken);
        return employees.Count == uniqueIds.Length ? employees : null;
    }

    private static TeamDto ToDto(Team team) => new(
        team.Id,
        team.Name,
        team.Description,
        team.CreatedAt,
        team.Employees.OrderBy(employee => employee.LastName).ThenBy(employee => employee.FirstName)
            .Select(employee => new TeamMemberDto(employee.Id, employee.FirstName, employee.LastName, employee.Position))
            .ToList());
}

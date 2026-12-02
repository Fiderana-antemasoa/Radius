using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<Team> Teams => Set<Team>();
    public DbSet<LeaveRequest> LeaveRequests => Set<LeaveRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Employee>(entity =>
        {
            entity.HasIndex(employee => employee.Email).IsUnique();
            entity.HasOne(employee => employee.Team)
                .WithMany(team => team.Employees)
                .HasForeignKey(employee => employee.TeamId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Team>(entity => entity.HasIndex(team => team.Name).IsUnique());

        modelBuilder.Entity<LeaveRequest>(entity =>
        {
            entity.HasOne(request => request.Employee)
                .WithMany()
                .HasForeignKey(request => request.EmployeeId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(request => new { request.Status, request.StartDate });
        });
    }
}

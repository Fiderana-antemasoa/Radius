using System.ComponentModel.DataAnnotations;

namespace backend.Models;

public sealed class LeaveRequest
{
    public int Id { get; set; }

    [Required]
    public int EmployeeId { get; set; }

    public Employee? Employee { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    [Required, StringLength(500)]
    public string Reason { get; set; } = string.Empty;

    [Required, StringLength(20), RegularExpression("^(En attente|Approuvée|Refusée)$")]
    public string Status { get; set; } = "En attente";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

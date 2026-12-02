using System.ComponentModel.DataAnnotations;

namespace backend.Models;

public sealed class Employee
{
    public int Id { get; set; }

    [Required, StringLength(80)]
    public string FirstName { get; set; } = string.Empty;

    [Required, StringLength(80)]
    public string LastName { get; set; } = string.Empty;

    [Required, EmailAddress, StringLength(180)]
    public string Email { get; set; } = string.Empty;

    [StringLength(30)]
    public string Phone { get; set; } = string.Empty;

    [Required, StringLength(100)]
    public string Department { get; set; } = string.Empty;

    [Required, StringLength(120)]
    public string Position { get; set; } = string.Empty;

    public DateOnly HireDate { get; set; }

    public int? TeamId { get; set; }

    public Team? Team { get; set; }

    [Required, RegularExpression("^(Actif|Congé|Inactif)$")]
    public string Status { get; set; } = "Actif";
}

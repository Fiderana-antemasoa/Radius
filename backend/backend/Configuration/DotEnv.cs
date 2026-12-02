using System.Web;
using Npgsql;

namespace backend.Configuration;

public static class DotEnv
{
    public static void Load(string filePath)
    {
        if (!File.Exists(filePath)) return;

        foreach (var rawLine in File.ReadAllLines(filePath))
        {
            var line = rawLine.Trim();
            if (line.Length == 0 || line.StartsWith('#')) continue;
            if (line.StartsWith("export ", StringComparison.Ordinal)) line = line[7..].TrimStart();

            var separator = line.IndexOf('=');
            if (separator < 1) continue;

            var key = line[..separator].Trim();
            var value = line[(separator + 1)..].Trim();
            if (value.Length >= 2 && ((value[0] == '"' && value[^1] == '"') || (value[0] == '\'' && value[^1] == '\'')))
                value = value[1..^1];
            if (value.Length == 0) continue;

            if (key.Equals("DATABASE_URL", StringComparison.OrdinalIgnoreCase))
                key = "ConnectionStrings__DefaultConnection";

            if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(key)))
                Environment.SetEnvironmentVariable(key, value);
        }
    }

    public static string NormalizePostgresConnectionString(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) ||
            (uri.Scheme != "postgres" && uri.Scheme != "postgresql"))
            return value;

        var credentials = uri.UserInfo.Split(':', 2);
        if (credentials.Length != 2 || string.IsNullOrWhiteSpace(uri.Host) || string.IsNullOrWhiteSpace(uri.AbsolutePath.Trim('/')))
            throw new InvalidOperationException("DATABASE_URL doit contenir un hôte, une base, un utilisateur et un mot de passe PostgreSQL.");

        var query = HttpUtility.ParseQueryString(uri.Query);
        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
            Database = Uri.UnescapeDataString(uri.AbsolutePath.Trim('/')),
            Username = Uri.UnescapeDataString(credentials[0]),
            Password = Uri.UnescapeDataString(credentials[1]),
            SslMode = ParseSslMode(query["sslmode"]),
            ChannelBinding = ParseChannelBinding(query["channel_binding"])
        };

        if (!string.IsNullOrWhiteSpace(query["application_name"]))
            builder.ApplicationName = query["application_name"];

        return builder.ConnectionString;
    }

    private static SslMode ParseSslMode(string? value) => value?.ToLowerInvariant() switch
    {
        "disable" => SslMode.Disable,
        "allow" => SslMode.Allow,
        "prefer" => SslMode.Prefer,
        "verify-ca" => SslMode.VerifyCA,
        "verify-full" => SslMode.VerifyFull,
        _ => SslMode.Require
    };

    private static ChannelBinding ParseChannelBinding(string? value) => value?.ToLowerInvariant() switch
    {
        "disable" => ChannelBinding.Disable,
        "require" => ChannelBinding.Require,
        _ => ChannelBinding.Prefer
    };
}

using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace ServicesVales.Windows;

internal sealed class VentanaVales : Form
{
    private static readonly Uri Portal = new("https://vales.up.railway.app/app/");

    private readonly WebView2 vista = new()
    {
        Dock = DockStyle.Fill,
        Visible = false
    };

    private readonly Panel estado = new() { Dock = DockStyle.Fill };

    private readonly Label mensaje = new()
    {
        AutoSize = true,
        MaximumSize = new Size(360, 0),
        Text = "Conectando con Vales…",
        Margin = new Padding(0, 0, 0, 12)
    };

    private readonly Button reintentar = new()
    {
        AutoSize = true,
        Text = "Reintentar",
        Visible = false
    };

    public VentanaVales()
    {
        Text = "Vales";
        Size = new Size(1180, 780);
        MinimumSize = new Size(360, 540);
        StartPosition = FormStartPosition.CenterScreen;

        var contenido = new FlowLayoutPanel
        {
            AutoSize = true,
            AutoSizeMode = AutoSizeMode.GrowAndShrink,
            FlowDirection = FlowDirection.TopDown,
            WrapContents = false,
            Padding = new Padding(24)
        };
        contenido.Controls.Add(mensaje);
        contenido.Controls.Add(reintentar);
        estado.Controls.Add(contenido);
        Controls.Add(vista);
        Controls.Add(estado);

        reintentar.Click += async (_, _) => await AbrirPortal();
        Shown += async (_, _) => await AbrirPortal();
    }

    private async Task AbrirPortal()
    {
        MostrarEstado("Conectando con Vales…", puedeReintentar: false);
        try
        {
            var navegador = vista.CoreWebView2;
            if (navegador is null)
            {
                var perfil = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "Services Vales",
                    "WebView2"
                );
                var entorno = await CoreWebView2Environment.CreateAsync(userDataFolder: perfil);
                if (IsDisposed) return;
                await vista.EnsureCoreWebView2Async(entorno);
                if (IsDisposed) return;
                navegador = vista.CoreWebView2 ?? throw new InvalidOperationException();
                navegador.Settings.AreHostObjectsAllowed = false;
                navegador.Settings.IsWebMessageEnabled = false;
                navegador.NavigationStarting += ValidarNavegacion;
                navegador.NavigationCompleted += VerificarCarga;
            }

            navegador.Navigate(Portal.AbsoluteUri);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            if (!IsDisposed) MostrarEstado("Instala Microsoft Edge WebView2 Runtime y vuelve a abrir Vales.");
        }
        catch (Exception error) when (error is InvalidOperationException or System.Runtime.InteropServices.COMException)
        {
            if (!IsDisposed) MostrarEstado("No se pudo abrir Vales. Inténtalo de nuevo.");
        }
    }

    private static void ValidarNavegacion(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        e.Cancel = !Uri.TryCreate(e.Uri, UriKind.Absolute, out var destino)
                   || destino.Scheme != Portal.Scheme
                   || destino.IdnHost != Portal.IdnHost
                   || destino.Port != Portal.Port
                   || destino.UserInfo.Length != 0;
    }

    private void VerificarCarga(object? sender, CoreWebView2NavigationCompletedEventArgs e)
    {
        if (e.IsSuccess && e.HttpStatusCode < 400)
        {
            estado.Visible = false;
            vista.Visible = true;
            return;
        }

        if (e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled)
            MostrarEstado("No se pudo conectar a Vales en Railway.");
    }

    private void MostrarEstado(string texto, bool puedeReintentar = true)
    {
        mensaje.Text = texto;
        reintentar.Visible = puedeReintentar;
        vista.Visible = false;
        estado.Visible = true;
    }
}

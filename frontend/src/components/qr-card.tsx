import QRCode from "qrcode";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";

interface QrCardProps {
  title: string;
  subtitle: string;
  url: string;
  accent?: "cyan" | "lime";
  downloadFilename: string;
}

export function QrCard({
  title,
  subtitle,
  url,
  accent = "cyan",
  downloadFilename,
}: QrCardProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  const darkColor = accent === "lime" ? "#C8D400" : "#00B4F1";

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: 220,
      margin: 2,
      color: {
        dark: darkColor,
        light: "#00000000",
      },
    }).then(setDataUrl);
  }, [url, darkColor]);

  const descargarPng = async () => {
    const png = await QRCode.toDataURL(url, {
      width: 512,
      margin: 3,
      color: {
        dark: darkColor,
        light: "#050505",
      },
    });
    const link = document.createElement("a");
    link.href = png;
    link.download = downloadFilename;
    link.click();
  };

  return (
    <div className="card-brand flex flex-col items-center p-4 text-center">
      <h3 className={`font-bold ${accent === "lime" ? "text-brand-lime" : "text-brand-cyan"}`}>
        {title}
      </h3>
      <p className="mt-1 text-xs text-brand-grey">{subtitle}</p>
      {dataUrl ? (
        <img src={dataUrl} alt={`QR ${title}`} className="mt-3 rounded-lg bg-black p-2" />
      ) : (
        <div className="mt-3 h-[220px] w-[220px] animate-pulse rounded-lg bg-brand-surface" />
      )}
      <p className="mt-2 break-all font-mono text-[10px] text-brand-grey">{url}</p>
      <button
        type="button"
        onClick={() => void descargarPng()}
        className="btn-brand-outline mt-3 flex items-center gap-2 rounded-lg px-4 py-2 text-xs"
      >
        <Download className="h-3.5 w-3.5" />
        Descargar PNG
      </button>
    </div>
  );
}

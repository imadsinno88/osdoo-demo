import { useEffect, useMemo, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { getRestaurantQrData } from "../../services/restaurantService";
import { usePlatformBranding } from "../../hooks/usePlatformBranding";

function downloadCanvas(id, filename) {
  const canvas = document.getElementById(id);
  if (!canvas) return;

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = filename;
  link.click();
}

function copyText(text) {
  navigator.clipboard.writeText(text).catch(() => {});
}

function openPrintWindow({ restaurantName, title, subtitle, url, platformName }) {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 24px;
            font-family: Arial, Helvetica, sans-serif;
            background: #f8fafc;
            color: #0f172a;
          }
          .card {
            width: 700px;
            margin: 0 auto;
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 28px;
            padding: 32px;
            box-shadow: 0 12px 40px rgba(15,23,42,0.08);
            text-align: center;
          }
          .eyebrow {
            font-size: 12px;
            letter-spacing: 0.18em;
            text-transform: uppercase;
            font-weight: 700;
            color: #0f766e;
          }
          .restaurant {
            margin-top: 10px;
            font-size: 34px;
            font-weight: 800;
            color: #0f172a;
          }
          .subtitle {
            margin-top: 10px;
            font-size: 18px;
            font-weight: 700;
            color: #475569;
          }
          .hint {
            margin-top: 8px;
            font-size: 14px;
            color: #64748b;
          }
          .qr-box {
            margin: 28px auto 0;
            width: 320px;
            height: 320px;
            border-radius: 24px;
            border: 1px solid #e2e8f0;
            display: flex;
            align-items: center;
            justify-content: center;
            background: white;
            padding: 18px;
          }
          .url {
            margin-top: 20px;
            font-size: 14px;
            word-break: break-all;
            color: #475569;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 18px;
            padding: 12px 14px;
          }
          .footer {
            margin-top: 18px;
            font-size: 13px;
            color: #94a3b8;
          }
          @media print {
            body {
              background: white;
              padding: 0;
            }
            .card {
              box-shadow: none;
              border: 1px solid #cbd5e1;
              width: 100%;
              max-width: 100%;
            }
          }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="eyebrow">${platformName} QR Menu</div>
          <div class="restaurant">${restaurantName}</div>
          <div class="subtitle">${title}</div>
          <div class="hint">${subtitle}</div>
          <div class="qr-box">
            <img id="qr-image" alt="${title}" style="width:100%;height:100%;object-fit:contain;" />
          </div>
          <div class="url">${url}</div>
          <div class="footer">Scan to open menu instantly</div>
        </div>
      </body>
    </html>
  `;

  const printWindow = window.open("", "_blank", "width=900,height=900");
  if (!printWindow) return;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  return printWindow;
}

function printFromCanvas({
  canvasId,
  restaurantName,
  title,
  subtitle,
  url,
  platformName,
}) {
  const sourceCanvas = document.getElementById(canvasId);
  if (!sourceCanvas) return;

  const printWindow = openPrintWindow({
    restaurantName,
    title,
    subtitle,
    url,
    platformName,
  });

  if (!printWindow) return;

  const image = printWindow.document.getElementById("qr-image");
  if (!image) return;

  image.src = sourceCanvas.toDataURL("image/png");

  image.onload = () => {
    printWindow.focus();
    printWindow.print();
  };
}

function CardActions({
  copyLabel,
  openLabel,
  downloadLabel,
  printLabel,
  onCopy,
  openHref,
  onDownload,
  onPrint,
}) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <button
        type="button"
        onClick={onCopy}
        className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
      >
        {copyLabel}
      </button>

      <a
        href={openHref}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
      >
        {openLabel}
      </a>

      <button
        type="button"
        onClick={onDownload}
        className="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
      >
        {downloadLabel}
      </button>

      <button
        type="button"
        onClick={onPrint}
        className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-4 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
      >
        {printLabel}
      </button>
    </div>
  );
}

function PrintablePreviewCard({
  title,
  subtitle,
  canvasId,
  value,
  url,
  restaurantName,
  onCopy,
  onDownload,
  onPrint,
  openLabel,
  copyLabel,
  downloadLabel,
  printLabel,
  platformName,
}) {
  return (
    <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
      <div className="rounded-[28px] border border-slate-200 bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF8F5] p-5">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
          {platformName} Premium Card
        </p>

        <h2 className="mt-3 text-2xl font-black text-slate-900">{title}</h2>

        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>

        <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
              Restaurant
            </p>

            <h3 className="mt-2 text-2xl font-black text-slate-900">
              {restaurantName || "Restaurant"}
            </h3>

            <div className="mt-6 flex justify-center">
              <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                <QRCodeCanvas
                  id={canvasId}
                  value={value}
                  size={220}
                  includeMargin={true}
                />
              </div>
            </div>

            <p className="mt-5 text-sm font-medium text-slate-500">
              Scan to open instantly
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm break-all text-slate-700">
          {url}
        </div>

        <CardActions
          copyLabel={copyLabel}
          openLabel={openLabel}
          downloadLabel={downloadLabel}
          printLabel={printLabel}
          onCopy={onCopy}
          openHref={url}
          onDownload={onDownload}
          onPrint={onPrint}
        />
      </div>
    </div>
  );
}

export default function QrPage() {
  const { platformName } = usePlatformBranding();
  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [menuUrl, setMenuUrl] = useState("");
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(1);

  useEffect(() => {
    async function loadData() {
      try {
        const data = await getRestaurantQrData();
        setRestaurant(data.restaurant);
        setMenuUrl(data.menuUrl);
        setTables(data.tables);
      } catch (error) {
        console.error("Failed to load QR data:", error);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const selectedTableUrl = useMemo(() => {
    const found = tables.find(
      (table) => Number(table.number) === Number(selectedTable)
    );
    return found?.url || "";
  }, [tables, selectedTable]);

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[32px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">
          QR Menu System
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
          QR Codes
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Premium branded QR cards for your public menu and table ordering.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <PrintablePreviewCard
          title="Main Menu QR"
          subtitle={`This QR opens the public menu for ${
            restaurant?.name || "your restaurant"
          }.`}
          canvasId="restaurant-main-qr"
          value={menuUrl}
          url={menuUrl}
          restaurantName={restaurant?.name}
          platformName={platformName}
          onCopy={() => copyText(menuUrl)}
          onDownload={() =>
            downloadCanvas(
              "restaurant-main-qr",
              `${restaurant?.slug || "restaurant"}-menu-qr.png`
            )
          }
          onPrint={() =>
            printFromCanvas({
              canvasId: "restaurant-main-qr",
              restaurantName: restaurant?.name || "Restaurant",
              title: "Main Menu",
              subtitle: "Scan to browse the restaurant menu",
              url: menuUrl,
              platformName,
            })
          }
          copyLabel="Copy Link"
          openLabel="Open Menu"
          downloadLabel="Download QR"
          printLabel="Print Card"
        />

        <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
          <div className="rounded-[28px] border border-slate-200 bg-gradient-to-br from-[#FFF8F5] via-white to-[#ECFEFF] p-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#F97360]">
              Table QR Card
            </p>

            <h2 className="mt-3 text-2xl font-black text-slate-900">
              Table QR
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Generate a premium QR card for table-based ordering.
            </p>

            <div className="mt-5">
              <label className="mb-2 block text-sm font-bold text-slate-800">
                Table Number
              </label>
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(Number(e.target.value))}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900"
              >
                {tables.map((table) => (
                  <option key={table.number} value={table.number}>
                    Table {table.number}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm">
              <div className="text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  {restaurant?.name || "Restaurant"}
                </p>

                <h3 className="mt-2 text-2xl font-black text-slate-900">
                  Table {selectedTable}
                </h3>

                <div className="mt-6 flex justify-center">
                  <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                    <QRCodeCanvas
                      id="restaurant-table-qr"
                      value={selectedTableUrl}
                      size={220}
                      includeMargin={true}
                    />
                  </div>
                </div>

                <p className="mt-5 text-sm font-medium text-slate-500">
                  Scan to place an order from this table
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm break-all text-slate-700">
              {selectedTableUrl}
            </div>

            <CardActions
              copyLabel="Copy Table Link"
              openLabel="Open Table Menu"
              downloadLabel="Download Table QR"
              printLabel="Print Table Card"
              onCopy={() => copyText(selectedTableUrl)}
              openHref={selectedTableUrl}
              onDownload={() =>
                downloadCanvas(
                  "restaurant-table-qr",
                  `${restaurant?.slug || "restaurant"}-table-${selectedTable}-qr.png`
                )
              }
              onPrint={() =>
                printFromCanvas({
                  canvasId: "restaurant-table-qr",
                  restaurantName: restaurant?.name || "Restaurant",
                  title: `Table ${selectedTable}`,
                  subtitle: "Scan to start ordering from this table",
                  url: selectedTableUrl,
                  platformName,
                })
              }
            />
          </div>
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Print Cards Preview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Premium table cards ready for restaurant use.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center rounded-2xl bg-[#14B8A6] px-5 py-3 text-sm font-extrabold text-white shadow-[0_16px_35px_rgba(20,184,166,0.20)] transition hover:-translate-y-0.5 hover:bg-[#0f9f90]"
          >
            Print Current Page
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <div
              key={table.number}
              className="rounded-[28px] border border-slate-200 bg-gradient-to-br from-[#ECFEFF] via-white to-[#FFF8F5] p-5 shadow-sm"
            >
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-600">
                  {platformName} Table Card
                </p>

                <h3 className="mt-3 text-xl font-black text-slate-900">
                  {restaurant?.name || "Restaurant"}
                </h3>

                <p className="mt-1 text-sm font-semibold text-slate-500">
                  Table {table.number}
                </p>

                <div className="mt-5 flex justify-center">
                  <div className="rounded-[18px] border border-slate-200 bg-white p-3">
                    <QRCodeCanvas
                      value={table.url}
                      size={150}
                      includeMargin={true}
                    />
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-500">
                  Scan to open menu instantly
                </p>

                <button
                  type="button"
                  onClick={() => copyText(table.url)}
                  className="mt-4 inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                >
                  Copy Link
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

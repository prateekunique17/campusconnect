import { useState, useEffect } from "react";
import { fetchStudentCertificates } from "../content/supabaseApi.js";
import { formatDate } from "../content/storage.js";

export default function StudentCertificates({ activeUser }) {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [previewCert, setPreviewCert] = useState(null);

  useEffect(() => {
    fetchStudentCertificates(activeUser.email)
      .then(setCertificates)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeUser.email]);

  return (
    <main className="container stu-page">
      <div className="org-panel-head">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Credentials
          </p>
          <h1>My Certificates</h1>
        </div>
      </div>

      {loading ? (
        <div className="org-panel">
          <p className="org-empty">Loading certificates...</p>
        </div>
      ) : certificates.length === 0 ? (
        <div className="org-panel org-empty-box">
          <h3>No certificates available yet</h3>
          <p>
            Participation certificates issued by event organizers will appear here.
          </p>
        </div>
      ) : (
        <div className="org-events-grid">
          {certificates.map((cert) => (
            <article key={cert.id} className="org-event-card">
              <div className="org-event-body">
                <span className="tag">{cert.status || "Issued"}</span>
                <h3>{cert.event_title}</h3>
                <p className="org-event-meta">
                  Issued: {formatDate(cert.issued_at)}
                </p>
                <p className="org-event-meta">{cert.file_name || "Certificate.pdf"}</p>
                <div className="org-card-actions">
                  <button
                    type="button"
                    className="org-btn-sm"
                    onClick={() => setPreviewCert(cert)}
                  >
                    Preview
                  </button>
                  <a
                    href={cert.file_url}
                    download={cert.file_name || `${cert.event_title}_Certificate.pdf`}
                    className="btn"
                    style={{ padding: "6px 12px", fontSize: "0.82rem" }}
                  >
                    Download PDF
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {previewCert && (
        <div
          className="org-modal-backdrop"
          onClick={() => setPreviewCert(null)}
        >
          <div
            className="org-modal"
            style={{ maxWidth: "760px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="org-modal-head">
              <h3>{previewCert.event_title} — Certificate</h3>
              <button
                type="button"
                className="org-close-btn"
                onClick={() => setPreviewCert(null)}
              >
                ✕
              </button>
            </div>
            <iframe
              src={previewCert.file_url}
              title={previewCert.event_title}
              style={{
                width: "100%",
                height: "460px",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                background: "#fff",
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}

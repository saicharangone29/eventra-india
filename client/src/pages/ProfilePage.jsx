import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Sparkles, FileCheck2, Download, Lock, Upload, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { apiRequest, downloadProtectedFile } from '../services/api.js';
import { GlassCard, NeonButton, RoleBadge, StatusBadge } from '../components/ui/GlassUI.jsx';
import { readValidatedUploadFile } from '../utils/format.js';

const DOC_TYPES_BY_ROLE = {
  organizer: [
    'Company / Proprietor PAN',
    'GSTIN Registration Certificate',
    'Incorporation / MSME Udyam Certificate',
    'Cancelled Corporate Bank Cheque',
    'Fire & Public Event Venue NOC'
  ],
  vendor: [
    'Business / Proprietor PAN',
    'GSTIN / MSME Udyam Certificate',
    'Trade / FSSAI / Shop Act License',
    'Cancelled Bank Cheque / Passbook Proof'
  ]
};

export function ProfilePage() {
  const { user, updateProfile, refreshUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: user?.name || '',
    title: user?.title || '',
    organization: user?.organization || '',
    bio: user?.bio || '',
    interestsText: (user?.interests || []).join(', '),
    skillsText: (user?.skills || []).join(', '),
    networkingOptIn: user?.networkingOptIn ?? true
  });
  const [saving, setSaving] = useState(false);

  const isPartner = user?.role === 'organizer' || user?.role === 'vendor';
  const docTypeOptions = DOC_TYPES_BY_ROLE[user?.role] || DOC_TYPES_BY_ROLE.vendor;
  const kycUpdateRequested = Boolean(user?.kycUpdateRequest?.requested);
  const canUploadKycDoc = kycUpdateRequested || user?.verificationStatus === 'rejected' || user?.verificationStatus === 'pending_review';
  const requestedDocList = user?.kycUpdateRequest?.requestedDocs?.length
    ? user.kycUpdateRequest.requestedDocs
    : docTypeOptions;
  const [kycForm, setKycForm] = useState({
    docType: requestedDocList[0] || user?.kycDocuments?.[0]?.docType || docTypeOptions[0],
    docNumber: '',
    fileName: '',
    mimeType: 'application/pdf',
    fileContentBase64: ''
  });
  const [submittingKyc, setSubmittingKyc] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: form.name,
        title: form.title,
        organization: form.organization,
        bio: form.bio,
        interests: form.interestsText.split(',').map((s) => s.trim()).filter(Boolean),
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        networkingOptIn: form.networkingOptIn
      });
      toast('Profile preferences saved!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateKycDoc = async (e) => {
    e.preventDefault();
    if (!kycForm.docNumber.trim() || kycForm.docNumber.trim().length < 4) {
      toast('Please enter a valid document number (minimum 4 characters).', 'error');
      return;
    }
    if (!kycForm.fileContentBase64) {
      toast('Please attach the updated document file (JPEG, PNG, or PDF up to 1 MB).', 'error');
      return;
    }

    setSubmittingKyc(true);
    try {
      const res = await apiRequest('/auth/resubmit-kyc', {
        method: 'POST',
        body: {
          kycDocuments: [
            {
              docType: kycForm.docType,
              docNumber: kycForm.docNumber.trim().toUpperCase(),
              fileName: kycForm.fileName,
              mimeType: kycForm.mimeType,
              fileContentBase64: kycForm.fileContentBase64
            }
          ]
        }
      });
      await refreshUser();
      toast(
        res.portalBlocked
          ? 'Updated KYC document submitted. Workspace access is paused until Super Admin verifies.'
          : 'Requested document uploaded for Super Admin review. Your portal remains active!',
        'success'
      );
      setKycForm((prev) => ({ ...prev, docNumber: '', fileName: '', fileContentBase64: '' }));
      navigate('/dashboard');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSubmittingKyc(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <GlassCard className="p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E4E4E7]">
          <div>
            {user?.role !== 'attendee' && <RoleBadge role={user?.role} />}
            <h1 className={`text-2xl font-bold text-[#18181B] font-display ${user?.role !== 'attendee' ? 'mt-2' : ''}`}>{user?.name}</h1>
            <p className="text-xs font-mono text-[#71717A]">{user?.email}</p>
          </div>
          {isPartner ? (
            <StatusBadge
              color={
                user?.verificationStatus === 'approved'
                  ? 'emerald'
                  : user?.verificationStatus === 'rejected'
                  ? 'rose'
                  : 'amber'
              }
            >
              <Sparkles className="w-3 h-3" />
              {user?.verificationStatus === 'approved'
                ? 'Verified Partner'
                : user?.verificationStatus === 'rejected'
                ? 'KYC Attention Needed'
                : 'Pending Admin Re-Verification'}
            </StatusBadge>
          ) : (
            <StatusBadge color="emerald"><Sparkles className="w-3 h-3" /> Verified Account</StatusBadge>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Full Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Organization</label>
            <input
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Bio</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Interests (comma separated)</label>
              <input
                value={form.interestsText}
                onChange={(e) => setForm({ ...form, interestsText: e.target.value })}
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#18181B] block mb-1.5">Skills (comma separated)</label>
              <input
                value={form.skillsText}
                onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#71717A] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.networkingOptIn}
              onChange={(e) => setForm({ ...form, networkingOptIn: e.target.checked })}
              className="w-4 h-4 accent-[#065F46]"
            />
            Allow peer networking recommendations at my events
          </label>

          <div className="flex justify-end">
            <NeonButton type="submit" variant="cyan" disabled={saving}>
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
            </NeonButton>
          </div>
        </form>
      </GlassCard>

      {isPartner && (
        <GlassCard className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#18181B] font-display flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#065F46]" /> Encrypted KYC Documents Vault
              </h2>
              <p className="text-xs text-[#71717A]">
                Documents are encrypted with AES-256-GCM and downloadable by you and Super Admin.
              </p>
            </div>
            <StatusBadge color="emerald"><Lock className="w-3 h-3" /> AES-256 Encrypted</StatusBadge>
          </div>

          {(user?.kycDocuments || []).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {user.kycDocuments.map((doc, idx) => (
                <div key={doc._id || idx} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E4E4E7] text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#18181B]">{doc.docType}</span>
                    <StatusBadge color={doc.verified ? 'emerald' : 'amber'}>{doc.verified ? 'Verified' : 'Pending Review'}</StatusBadge>
                  </div>
                  <p className="font-mono text-[#065F46] font-semibold">{doc.docNumber}</p>
                  {doc.s3Key && (
                    <p className="text-[10px] font-mono text-[#71717A] truncate" title={doc.s3Url || doc.s3Key}>
                      Mongo Link: {doc.s3Bucket || 's3'} / {doc.s3Key}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E4E4E7]">
                    <span className="text-[11px] text-[#71717A] truncate">
                      {doc.fileName} • {doc.storageProvider === 'aws_s3' ? 'AWS S3' : 'Encrypted Vault'}
                    </span>
                    <NeonButton
                      size="sm"
                      variant="glass"
                      onClick={() =>
                        downloadProtectedFile(doc.downloadUrl || `/auth/kyc-documents/${user._id}/${doc._id || idx}/download`, doc.fileName)
                          .catch((err) => toast(err.message, 'error'))
                      }
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </NeonButton>
                  </div>
                </div>
              ))}
            </div>
          )}

          {canUploadKycDoc ? (
            <form onSubmit={handleUpdateKycDoc} className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] border border-[#E4E4E7] space-y-4">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
                <span>
                  {kycUpdateRequested ? (
                    <>
                      <strong>Super Admin Requested Re-KYC Upload:</strong> {user?.kycUpdateRequest?.reason || 'Please upload the requested compliance document below.'}
                      {user?.verificationStatus === 'approved' && ' Your Organizer/Vendor portal remains fully operational while this single document is reviewed.'}
                    </>
                  ) : (
                    <>
                      <strong>Admin Re-Verification Required:</strong> Upload the corrected compliance document below for Super Admin approval.
                    </>
                  )}
                </span>
              </div>

              <h3 className="text-sm font-bold text-[#18181B] font-display">
                {kycUpdateRequested ? 'Upload Admin-Requested Compliance Document' : 'Update or Replace a Compliance Document'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[#18181B] font-semibold block mb-1">Requested Document Type</label>
                  <select
                    value={kycForm.docType}
                    onChange={(e) => setKycForm((prev) => ({ ...prev, docType: e.target.value }))}
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {Array.from(
                      new Set(
                        kycUpdateRequested && user?.kycUpdateRequest?.requestedDocs?.length
                          ? user.kycUpdateRequest.requestedDocs
                          : [...docTypeOptions, ...(user?.kycDocuments || []).map((d) => d.docType)]
                      )
                    ).map((dt) => (
                      <option key={dt} value={dt}>{dt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[#18181B] font-semibold block mb-1">Updated Document Number *</label>
                  <input
                    required
                    value={kycForm.docNumber}
                    onChange={(e) => setKycForm((prev) => ({ ...prev, docNumber: e.target.value }))}
                    placeholder="Enter updated PAN / GSTIN / License No."
                    className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E4E4E7] hover:border-[#065F46] text-xs font-semibold text-[#18181B] cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[#065F46]" />
                  <span>{kycForm.fileName || 'Attach Updated Document (JPEG, PNG or PDF ≤ 1 MB)'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      try {
                        const fileData = await readValidatedUploadFile(f, { allowPdf: true });
                        setKycForm((prev) => ({
                          ...prev,
                          fileName: fileData.fileName,
                          mimeType: fileData.mimeType,
                          fileContentBase64: fileData.fileContentBase64
                        }));
                      } catch (err) {
                        toast(err.message, 'error');
                      }
                    }}
                  />
                </label>

                <NeonButton type="submit" variant="amber" size="sm" disabled={submittingKyc}>
                  <Upload className="w-3.5 h-3.5" />
                  {submittingKyc ? 'Uploading...' : 'Submit Requested Document'}
                </NeonButton>
              </div>
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] flex items-center justify-between gap-3">
              <span>
                <strong>Compliance Verified:</strong> All KYC documents are verified. Document upload unlocks automatically only if Super Admin requests an updated file.
              </span>
              <StatusBadge color="emerald">Verified</StatusBadge>
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}

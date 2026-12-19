import React from 'react';
import { FileCheck2, Lock, ShieldCheck, Building2, Droplets } from 'lucide-react';
import { Modal } from './Modal';
import { StatusBadge } from './Badge';
import { formatDateTime } from '../../utils/helpers';

export function DocumentPreviewModal({ isOpen, onClose, doc, entityType, entityName, extraMeta }) {
  if (!doc) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Protected Verification Document"
      subtitle="Encrypted private storage · Accessible only to authorized LifeLink Administrators"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FAF9F6] border border-[#E7E4DC]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] text-[#EE4B56] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#15171A] truncate">{doc.fileName}</p>
              <p className="text-xs text-[#525866]">
                {doc.fileType} · {doc.fileSize} · Uploaded {formatDateTime(doc.uploadedAt)}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            <Lock className="w-3 h-3" /> Private
          </span>
        </div>

        <div className="rounded-2xl border border-[#E7E4DC] bg-white p-5 shadow-inner relative overflow-hidden">
          <div className="flex items-center justify-between border-b border-dashed border-[#E2DFD7] pb-3 mb-4">
            <div className="flex items-center gap-2">
              {entityType === 'Hospital' ? (
                <Building2 className="w-4 h-4 text-[#EE4B56]" />
              ) : (
                <Droplets className="w-4 h-4 text-[#EE4B56]" />
              )}
              <span className="text-xs font-bold uppercase tracking-wider text-[#525866]">
                {entityType === 'Hospital' ? 'Clinical Establishment Registration' : 'Certified Blood Grouping Report'}
              </span>
            </div>
            <StatusBadge status={extraMeta?.status || 'Pending'} />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#868C98] block">Subject Name</span>
              <span className="font-semibold text-[#15171A]">{entityName}</span>
            </div>
            {entityType === 'Hospital' ? (
              <>
                <div>
                  <span className="text-[#868C98] block">Registration No.</span>
                  <span className="font-semibold text-[#15171A]">{extraMeta?.regNumber || '—'}</span>
                </div>
                <div>
                  <span className="text-[#868C98] block">Hospital Category</span>
                  <span className="font-semibold text-[#15171A]">{extraMeta?.hospitalType || '—'}</span>
                </div>
                <div>
                  <span className="text-[#868C98] block">Issuing Authority</span>
                  <span className="font-semibold text-[#15171A]">
                    {doc.issuingAuthority || 'State Health Regulatory Authority'}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span className="text-[#868C98] block">Reported Blood Group</span>
                  <span className="font-bold text-[#EE4B56] text-sm">{extraMeta?.bloodGroup || '—'}</span>
                </div>
                <div>
                  <span className="text-[#868C98] block">Diagnostic Lab</span>
                  <span className="font-semibold text-[#15171A]">{doc.labName || 'Accredited Clinical Lab'}</span>
                </div>
                <div>
                  <span className="text-[#868C98] block">Lab Report ID</span>
                  <span className="font-semibold text-[#15171A]">{doc.reportId || 'VER-2026-LAB'}</span>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between text-[11px] text-[#525866]">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" /> File integrity &amp; MIME validated
            </span>
            <span>Access Logged · Role: ADMIN</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

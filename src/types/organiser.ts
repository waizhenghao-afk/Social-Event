export type OrganisationType = string;

export type OrganiserStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface OrganiserApplication {
  id: string;
  userId: string;
  applicantName: string;
  applicantEmail: string;
  applicantFaculty?: string;
  matricNumber?: string;
  organisationName: string;
  organisationType?: OrganisationType;
  position?: string;
  positionTitle?: string;
  advisorName?: string;
  advisorEmail?: string;
  purpose?: string;
  reason?: string;
  supportingInfo?: string;
  supportingDocumentUrl?: string;
  supportingDocumentSize?: number;
  supportingDocumentType?: string;
  contactInfo?: string;
  documentName?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface ApplyOrganiserRequest {
  organisationName: string;
  organisationType?: OrganisationType;
  position?: string;
  positionTitle?: string;
  advisorName?: string;
  advisorEmail?: string;
  purpose?: string;
  reason?: string;
  supportingInfo?: string;
  supportingDocumentUrl?: string;
  supportingDocumentSize?: number;
  supportingDocumentType?: string;
  contactInfo?: string;
  documentName?: string;
  /** Temporary browser File reference retained until submission */
  endorsementFile?: File | null;
}

export interface ReviewApplicationRequest {
  applicationId: string;
  decision: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
}

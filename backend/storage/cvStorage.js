import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';

const CLOUDINARY_PREFIX = 'cloudinary:';
const AUTHENTICATED_PREFIX = 'cloudinary-authenticated:';

export function parseStoredCv(storedName) {
  if (typeof storedName !== 'string') return null;
  // Keep legacy raw/upload identifiers intact. Never retry authenticated assets as public.
  if (storedName.startsWith(AUTHENTICATED_PREFIX)) {
    const publicId = storedName.slice(AUTHENTICATED_PREFIX.length);
    return publicId ? { provider: 'cloudinary', publicId, type: 'authenticated' } : null;
  }
  if (storedName.startsWith(CLOUDINARY_PREFIX)) {
    const publicId = storedName.slice(CLOUDINARY_PREFIX.length);
    return publicId ? { provider: 'cloudinary', publicId, type: 'upload' } : null;
  }
  return storedName ? { provider: 'local', storedName } : null;
}

function removeTempFile(filePath, unlinkImpl = fs.unlinkSync, onCleanupError) {
  if (!filePath) return;
  try {
    unlinkImpl(filePath);
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      onCleanupError?.(error);
    }
  }
}

export async function runCvApplicationWorkflow({
  storage,
  uploadedFile,
  applicantPayload,
  createApplicant,
  updateApplicant,
  deleteIncompleteApplication,
  removeLocalFile,
}) {
  let storageRef = null;
  let createdApplication = null;

  try {
    storageRef = await storage.upload(uploadedFile);
    createdApplication = await createApplicant({
      ...applicantPayload,
      cv_path: storageRef.storedName,
      resumeStoredName: storageRef.storedName,
    });
    const updatedApplication = await updateApplicant(createdApplication.id, {
      cv_url: `/api/admin/applications/${createdApplication.id}/cv`,
    });
    return updatedApplication || createdApplication;
  } catch (error) {
    if (createdApplication?.id && deleteIncompleteApplication) {
      await deleteIncompleteApplication(createdApplication.id).catch((cleanupError) => {
        console.error('[cv-storage] Incomplete applicant cleanup failed.', {
          code: cleanupError?.code,
        });
      });
    }
    if (storageRef?.provider === 'cloudinary') {
      await storage.delete(storageRef).catch((cleanupError) => {
        console.error('[cv-storage] Cloudinary cleanup failed.', {
          code: cleanupError?.code,
        });
      });
    } else if (storageRef?.provider === 'local') {
      removeLocalFile?.(uploadedFile);
    }
    throw error;
  }
}

export function createCvStorage(options = {}) {
  const provider = options.provider || process.env.CV_STORAGE_PROVIDER || 'local';
  const cloudinaryClient = options.cloudinaryClient || cloudinary;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  if (!['local', 'cloudinary'].includes(provider)) {
    throw new Error('CV_STORAGE_PROVIDER must be local or cloudinary.');
  }

  if (provider === 'cloudinary') {
    cloudinaryClient.config({
      cloud_name: options.cloudName || process.env.CLOUDINARY_CLOUD_NAME,
      api_key: options.apiKey || process.env.CLOUDINARY_API_KEY,
      api_secret: options.apiSecret || process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  return {
    provider,
    tempDir: provider === 'cloudinary'
      ? path.join(os.tmpdir(), 'jb-talent-cv-temp')
      : null,

    async upload(file) {
      if (provider === 'local') {
        return {
          provider: 'local',
          storedName: file.filename,
        };
      }

      if (!file?.path) throw new Error('Uploaded CV temporary file is missing.');

      const publicId = `cv-${crypto.randomUUID()}`;
      try {
        const result = await cloudinaryClient.uploader.upload(file.path, {
          resource_type: 'raw',
          type: 'authenticated',
          folder: options.folder || process.env.CLOUDINARY_CV_FOLDER,
          public_id: publicId,
          overwrite: false,
          unique_filename: false,
          use_filename: false,
        });
        if (!result.public_id || result.type !== 'authenticated' ||
            result.resource_type !== 'raw' || result.existing) {
          throw new Error('Could not confirm a new authenticated CV upload.');
        }
        return {
          provider: 'cloudinary',
          type: 'authenticated',
          publicId: result.public_id,
          storedName: `${AUTHENTICATED_PREFIX}${result.public_id}`,
          resourceType: 'raw',
        };
      } finally {
        removeTempFile(file.path, options.unlinkImpl, (cleanupError) => {
          console.error('[cv-storage] Temporary CV cleanup failed.', {
            code: cleanupError?.code,
          });
        });
      }
    },

    async delete(storageRef) {
      if (!storageRef) return;
      if (storageRef.provider === 'cloudinary' && storageRef.type === 'authenticated') {
        await cloudinaryClient.uploader.destroy(storageRef.publicId, {
          resource_type: 'raw',
          type: 'authenticated',
          invalidate: true,
        });
        return;
      }
      if (storageRef.provider === 'local' && storageRef.filePath) {
        removeTempFile(storageRef.filePath);
      }
    },

    async download({ publicId, type }) {
      if (!publicId || !['authenticated', 'upload'].includes(type)) {
        throw new Error('Invalid Cloudinary CV reference.');
      }
      if (!fetchImpl) throw new Error('Fetch is not available for CV downloads.');
      const deliveryUrl = cloudinaryClient.url(publicId, {
        resource_type: 'raw',
        type,
        secure: true,
        sign_url: true,
      });
      const response = await fetchImpl(deliveryUrl);
      if (!response.ok) {
        const error = new Error('Cloudinary CV download failed.');
        error.status = response.status;
        throw error;
      }
      return Buffer.from(await response.arrayBuffer());
    },
  };
}

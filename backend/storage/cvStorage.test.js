import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  createCvStorage,
  parseStoredCv,
  runCvApplicationWorkflow,
} from './cvStorage.js';

describe('CV storage adapter', () => {
  it('keeps local stored filenames unchanged', async () => {
    const storage = createCvStorage({ provider: 'local' });
    const result = await storage.upload({ filename: 'cv-local.pdf' });

    assert.deepEqual(result, {
      provider: 'local',
      storedName: 'cv-local.pdf',
    });
  });

  it('uploads authenticated raw CVs and stores only a typed identifier', async (t) => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-talent-cv-storage-'));
    t.after(() => fs.rmSync(tempRoot, { recursive: true, force: true }));
    const tempFile = path.join(tempRoot, 'cv.pdf');
    fs.writeFileSync(tempFile, '%PDF-1.4');

    const calls = [];
    const cloudinaryClient = {
      config() {},
      uploader: {
        async upload(filePath, options) {
          calls.push({ filePath, options });
          return {
            public_id: 'jb-talent/cvs/cv-test', type: 'authenticated', resource_type: 'raw',
            secure_url: 'https://example.test/secret',
          };
        },
        async destroy() {},
      },
      url() {},
    };
    const storage = createCvStorage({
      provider: 'cloudinary',
      cloudinaryClient,
      cloudName: 'test-cloud',
      apiKey: 'test-key',
      apiSecret: 'test-secret',
    });

    const result = await storage.upload({ path: tempFile });

    assert.equal(result.provider, 'cloudinary');
    assert.equal(result.publicId, 'jb-talent/cvs/cv-test');
    assert.equal(result.storedName, 'cloudinary-authenticated:jb-talent/cvs/cv-test');
    assert.equal(result.type, 'authenticated');
    assert.doesNotMatch(JSON.stringify(result), /secret|https:|test-key/);
    assert.equal(calls[0].options.resource_type, 'raw');
    assert.equal(calls[0].options.type, 'authenticated');
    assert.equal(calls[0].options.overwrite, false);
    assert.equal(fs.existsSync(tempFile), false);
  });

  it('rejects unconfirmed privacy or an existing asset without deleting it', async () => {
    for (const response of [{ type: 'upload' }, { type: 'authenticated', existing: true }, {}]) {
      let removed = false;
      const storage = createCvStorage({
        provider: 'cloudinary',
        cloudinaryClient: {
          config() {},
          uploader: {
            upload: async () => ({ public_id: 'cv', resource_type: 'raw', ...response }),
            destroy: () => assert.fail('Existing assets must not be changed'),
          },
        },
        unlinkImpl() { removed = true; },
      });
      await assert.rejects(storage.upload({ path: 'mock-file' }), /authenticated/);
      assert.equal(removed, true);
    }
  });

  it('cleans up failed authenticated uploads and ignores legacy assets', async () => {
    const calls = [];
    const cloudinaryClient = {
      config() {},
      uploader: {
        async destroy(publicId, options) {
          calls.push({ publicId, options });
        },
      },
      url() {},
    };
    const storage = createCvStorage({
      provider: 'cloudinary',
      cloudinaryClient,
      cloudName: 'test-cloud',
      apiKey: 'test-key',
      apiSecret: 'test-secret',
    });

    await storage.delete({
      provider: 'cloudinary',
      publicId: 'jb-talent/cvs/cv-test',
      type: 'authenticated',
    });
    await storage.delete(parseStoredCv('cloudinary:legacy'));

    assert.deepEqual(calls, [{
      publicId: 'jb-talent/cvs/cv-test',
      options: { resource_type: 'raw', type: 'authenticated', invalidate: true },
    }]);
  });

  it('signs authenticated and legacy downloads with their respective delivery types', async () => {
    const types = [];
    const cloudinaryClient = {
      config() {},
      uploader: {},
      url(publicId, options) {
        assert.equal(publicId, 'jb-talent/cvs/cv-test');
        assert.equal(options.resource_type, 'raw');
        assert.equal(options.sign_url, true);
        assert.equal(options.secure, true);
        types.push(options.type);
        return 'https://example.test/cv';
      },
    };
    const storage = createCvStorage({
      provider: 'cloudinary',
      cloudinaryClient,
      fetchImpl: async () => new Response('%PDF-1.4', { status: 200 }),
      cloudName: 'test-cloud',
      apiKey: 'test-key',
      apiSecret: 'test-secret',
    });

    for (const prefix of ['cloudinary-authenticated:', 'cloudinary:']) {
      const result = await storage.download(parseStoredCv(prefix + 'jb-talent/cvs/cv-test'));
      assert.equal(result.toString(), '%PDF-1.4');
    }
    assert.deepEqual(types, ['authenticated', 'upload']);
  });

  it('never retries an authenticated download through public delivery', async () => {
    const types = [];
    const storage = createCvStorage({
      provider: 'cloudinary',
      cloudinaryClient: {
        config() {},
        url(_id, options) { types.push(options.type); return 'https://example.test/secret'; },
      },
      fetchImpl: async () => new Response('', { status: 403 }),
    });
    await assert.rejects(storage.download(parseStoredCv('cloudinary-authenticated:cv')), /download failed/);
    assert.deepEqual(types, ['authenticated']);
  });

  it('parses prefixed Cloudinary and legacy local stored names', () => {
    assert.deepEqual(
      parseStoredCv('cloudinary:jb-talent/cvs/cv-test'),
      { provider: 'cloudinary', publicId: 'jb-talent/cvs/cv-test', type: 'upload' },
    );
    assert.deepEqual(
      parseStoredCv('cv-local.pdf'),
      { provider: 'local', storedName: 'cv-local.pdf' },
    );
  });

  it('cleans Cloudinary and deletes only the newly created application after update failure', async () => {
    let destroyCount = 0;
    let deletedApplicationId = null;
    const storage = {
      provider: 'cloudinary',
      async upload() {
        return {
          provider: 'cloudinary',
          publicId: 'jb-talent/cvs/cv-test',
          storedName: 'cloudinary:jb-talent/cvs/cv-test',
        };
      },
      async delete() {
        destroyCount += 1;
      },
    };

    await assert.rejects(
      runCvApplicationWorkflow({
        storage,
        uploadedFile: { path: '/tmp/cv.pdf' },
        applicantPayload: {},
        createApplicant: async () => ({ id: 'app-new' }),
        updateApplicant: async () => {
          throw new Error('update failed');
        },
        deleteIncompleteApplication: async (id) => {
          deletedApplicationId = id;
        },
      }),
      /update failed/,
    );

    assert.equal(deletedApplicationId, 'app-new');
    assert.equal(destroyCount, 1);
  });

  it('does not mask a successful upload when temporary-file cleanup fails', async () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jb-talent-cv-cleanup-'));
    const tempFile = path.join(tempRoot, 'cv.pdf');
    fs.writeFileSync(tempFile, '%PDF-1.4');
    const cloudinaryClient = {
      config() {},
      uploader: {
        async upload() {
          return { public_id: 'jb-talent/cvs/cv-test', type: 'authenticated', resource_type: 'raw' };
        },
      },
    };
    const storage = createCvStorage({
      provider: 'cloudinary',
      cloudinaryClient,
      unlinkImpl: () => {
        throw Object.assign(new Error('cleanup denied'), { code: 'EACCES' });
      },
    });

    const originalError = console.error;
    console.error = () => {};
    let result;
    try {
      result = await storage.upload({ path: tempFile });
    } finally {
      console.error = originalError;
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }

    assert.equal(result.publicId, 'jb-talent/cvs/cv-test');
  });
});

# Internal Development Roadmap

> This is a working project document. It is not a user guide or a release schedule. It records development directions and tasks discussed during the project.

## Roadmap

The plan is intentionally short. New features should not be added “just in case”: fix confirmed problems first, then work on what is needed for the next real task.

### A. Stabilize existing downloads — current priority

- [ ] Verify ZIP cancellation in Edge: no empty or incomplete archives should be left behind.
  - [x] Delay creation of the temporary archive until the first media item is ready; do not finalize an empty archive (regular downloads and queue).
  - [x] Build ZIP files in a temporary OPFS file; expose the user-selected destination file only after successful archive finalization (regular downloads and queue).
  - [x] Mark media as downloaded only after the final ZIP has been closed successfully; if cancelled before the save stage, return items written to the temporary archive to the cancelled state.
  - [ ] Manually test cancellation before the first file, during writing, after several files, and during the final copy in Edge.
  - [ ] Test behavior when the OPFS quota is exhausted and verify a clean failure instead of direct writing when OPFS is unavailable.
- [ ] Test pause / resume for individual tasks and the entire queue, including transitions between files.
- [ ] Verify that one file failing does not stop the rest of a batch.
- [ ] Verify Retry: only failed items should be retried, not the entire completed task.
- [ ] Verify queue state reconciliation after Edge restarts and the UI is closed.
- [ ] Test large queues, multiple ZIP tasks, folder and ZIP output, mixed websites, and mixed modes.
- [ ] Verify that cancellation does not create a zero-byte archive or leave a background download running.

**Do not add more buttons or settings until the existing workflows have been tested.**

### B. Scanning accuracy — current priority

- [ ] Fix specific, confirmed omissions on posts, galleries, carousels, and individual pages.
- [ ] Distinguish three different outcomes: the website did not return data; the adapter failed to extract media; media was found but did not download.
- [ ] Make counters accurate so that utility images, avatars, and previews are not reported as useful originals.
- [ ] Preserve original media URLs and metadata when the website provides them.
- [ ] Test large collections and pagination without automatic scrolling.

Do not build a separate heavyweight analytics system. Clear diagnostics that help identify the cause of a specific failure are sufficient.

### C. X / Twitter — next major integration after research

- [ ] Continue researching real X GraphQL responses with the separate collector.
- [ ] Identify the structures for TweetDetail, timelines / profiles, pagination cursors, and attachments.
- [ ] Implement the X adapter in the main extension based on captured responses.
- [ ] Test individual posts, timelines, profiles, images, video, and carousels.
- [ ] Test pagination and deduplication across pages.
- [ ] Do not consider X supported until the adapter passes real tests in Edge.

**The X collector is a separate research tool.** It is delivered to the user as a ZIP archive in chat and is not committed to the main repository. Only the verified adapter belongs in the main project.

### D. Architecture — only when necessary

The shared media model, adapter runtime, and queue already exist. Do not rewrite them for abstract “universality”.

Change shared architecture only when:

- It is required for the X adapter or another agreed website.
- A concrete bug cannot be fixed reliably at the local level.
- The same logic is genuinely duplicated and makes maintenance harder.

Try a new approach in one adapter first, verify compatibility, and then migrate the others gradually.

## Explicitly out of scope for now

- Automatic page scrolling.
- A cloud history system or cross-device synchronization.
- Content / hash-based duplicate detection without a confirmed need.
- A major UI redesign or settings added merely to increase the number of options.
- A mass refactor of all adapters.
- New websites before current integrations are stable and work on X has progressed.
- A separate formal performance benchmark.
- Automatically downloading all content without scanning and user selection first.

import { expect, test } from '@playwright/test';

import { openTodoFromHome } from '../../participantHome';
import {
  addQuestionnaireComments,
  approveDeliverableSpecies,
  approveQuestionInQuestionnaire,
  approveQuestionnaireDeliverable,
  navigateToConsoleDeliverables,
  requestQuestionUpdatesQuestionnaire,
  requestUpdateDeliverableSpecies,
  requestUpdateQuestionnaire,
  validateConsoleQuestionnaireStatusCard,
  validateQuestionnaireQuestionUpdateComments,
  validateQuestionnaireUpdateComments,
} from '../../utils/consoleDeliverable';
import { navigateConsoleToParticipant, navigateHome } from '../../utils/navigation';
import {
  deleteDeliverableSpecies,
  fillQuestionnaireInputField,
  fillQuestionnaireLinkField,
  fillQuestionnaireTableTextField,
  fillQuestionnaireTextarea,
  fillSpeciesModalRationale,
  navigateToParticipantDeliverables,
  saveSpeciesModal,
  selectQuestionnaireDropdown,
  selectSpeciesModalDropdown,
  uploadDeliverableDocument,
  validateQuestionnaireField,
  validateQuestionnaireOverallStatus,
  validateQuestionnaireStatusCard,
  validateQuestionnaireTableFields,
  validateSpeciesStatus,
  verifyHomepageDeliverableStatus,
} from '../../utils/participantDeliverable';
import { changeToSuperAdmin } from '../../utils/userUtils';
import { exactOptions, fillDateField, selectOrg, waitFor } from '../../utils/utils';

test.describe('DeliverableTests', () => {
  test.beforeEach(async ({ page, context, baseURL }) => {
    await changeToSuperAdmin(context, baseURL);
    await page.goto('/');
    await waitFor(page, '#home');
    await selectOrg(page, 'Terraformation (staging)');
  });

  test('Questionnaire Deliverable', async ({ page }) => {
    const deliverableName = 'Phase 1 Questions';
    const today = new Date();
    const todayString = today.toISOString().split('T')[0];

    await verifyHomepageDeliverableStatus(deliverableName, 'Incomplete', true, 'Not Submitted', page);

    await page.getByText('Deliverables', exactOptions).click();
    await expect(page.getByRole('link', { name: deliverableName, ...exactOptions })).toBeVisible(); // waits for table to load
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();

    // missing required fields shows error
    await expect(page.getByText('What number of native species will you plant in this project?')).toBeVisible();
    await page.getByRole('button', { name: 'Submit for Approval' }).click();
    await page.getByRole('button', { name: 'Submit', ...exactOptions }).click();
    await expect(
      page.getByText('Check that all required questions are filled out before submitting', exactOptions)
    ).toBeVisible();

    await page.getByRole('button', { name: 'Edit' }).click();

    // under min value shows error
    await fillQuestionnaireInputField('What number of native species will you plant in this project? *', '-1', page);
    await expect(page.getByText('The value is below the minimum value of 0', exactOptions)).toBeVisible();
    // over max value shows error
    await fillQuestionnaireInputField('What number of native species will you plant in this project? *', '1001', page);
    await expect(page.getByText('The value is above the maximum value of 1000', exactOptions)).toBeVisible();
    await fillQuestionnaireInputField('What number of native species will you plant in this project? *', '1000', page);

    // dependent fields
    await fillQuestionnaireInputField('What number of non-native species will you plant in this project?', '4', page);
    await expect(page.getByText('What is the reason these non-native species are being planted?')).toBeHidden();
    await fillQuestionnaireInputField('What number of non-native species will you plant in this project?', '5', page);
    await expect(page.getByText('What is the reason these non-native species are being planted?')).toBeVisible();

    await selectQuestionnaireDropdown(
      'What is the reason these non-native species are being planted?',
      'sustainable timber',
      page
    );
    await fillQuestionnaireInputField('TEST Organization Name', 'TestOrganizationName', page);
    await fillQuestionnaireLinkField(
      'What sources have been consulted to create your species list?',
      'https://example.com',
      'Link Title',
      page
    );

    await selectQuestionnaireDropdown(
      'Does the land at the project site require preparation before the planting begins?',
      'do',
      page
    );
    await fillQuestionnaireTextarea(
      'If so, please write out the steps and time needed to complete the land preparation',
      "Because I'm testing stuff",
      page
    );
    await fillQuestionnaireTableTextField(
      'invasive and problematic species that would need to be removed',
      0,
      'TestLocalName',
      page
    );
    await fillQuestionnaireTableTextField(
      'invasive and problematic species that would need to be removed',
      2,
      'TestScientificName',
      page
    );
    await fillQuestionnaireTableTextField(
      'invasive and problematic species that would need to be removed',
      4,
      'TestOtherFacts',
      page
    );
    const startDateQuestion = page.getByText('What is the start date of the Project?').locator('../../../..');
    await fillDateField(startDateQuestion.getByRole('group', { name: 'select date' }), todayString);
    await page.getByRole('button', { name: 'Save' }).click();

    await validateQuestionnaireField('What number of native species will you plant in this project?', '1000', page);
    await validateQuestionnaireField('What number of non-native species will you plant in this project?', '5', page);
    await validateQuestionnaireField(
      'What is the reason these non-native species are being planted?',
      'sustainable timber',
      page
    );
    await validateQuestionnaireField('TEST Organization Name', 'TestOrganizationName', page);
    await validateQuestionnaireField(
      'What sources have been consulted to create your species list?',
      'Link Title',
      page
    );
    await validateQuestionnaireField(
      'Does the land at the project site require preparation before the planting begins?',
      'do',
      page
    );
    await validateQuestionnaireField(
      'If so, please write out the steps and time needed to complete the land preparation',
      "Because I'm testing stuff",
      page
    );
    await validateQuestionnaireTableFields(
      'What are the invasive and problematic species that would need to be removed during land preparation?',
      ['TestLocalName', 'TestScientificName', 'TestOtherFacts'],
      page
    );
    await validateQuestionnaireField('What is the start date of the Project?', todayString, page);

    const inReviewVariables = [
      'What number of native species will you plant in this project?',
      'What number of non-native species will you plant in this project?',
      'What is the reason these non-native species are being planted?',
      'TEST Organization Name',
      'What sources have been consulted to create your species list?',
      'Does the land at the project site require preparation before the planting begins?',
      'If so, please write out the steps and time needed to complete the land preparation',
      'What are the invasive and problematic species that would need to be removed during land preparation?',
      'What is the start date of the Project?',
    ];
    for (const label of inReviewVariables) {
      await validateQuestionnaireStatusCard(label, 'In Review', page);
    }

    await validateQuestionnaireOverallStatus('Test Questionnaire for Phase 1', 'Not Submitted', page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Submit for Approval' }).click();
    await page.getByRole('button', { name: 'Submit', ...exactOptions }).click();
    await validateQuestionnaireOverallStatus('Test Questionnaire for Phase 1', 'In Review', page);

    await navigateHome(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'In Review', false, '', page);

    await navigateToConsoleDeliverables(page);
    await page.getByText(deliverableName).click();

    for (const label of inReviewVariables) {
      await validateConsoleQuestionnaireStatusCard(label, 'In Review', page);
    }

    await addQuestionnaireComments(
      'What number of non-native species will you plant in this project?',
      'This probably needs to be updated',
      page
    );
    await approveQuestionInQuestionnaire('What number of native species will you plant in this project?', page);
    await requestQuestionUpdatesQuestionnaire(
      'What number of non-native species will you plant in this project?',
      'This is wrong.',
      page
    );
    await requestUpdateQuestionnaire('You need to fix some stuff', page);

    await navigateConsoleToParticipant(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'Update Needed', true, 'Update Needed', page);
    await openTodoFromHome(deliverableName, page);

    await validateQuestionnaireUpdateComments('You need to fix some stuff', page);
    await validateQuestionnaireStatusCard(
      'What number of native species will you plant in this project?',
      'Approved',
      page
    );
    await validateQuestionnaireQuestionUpdateComments(
      'What number of non-native species will you plant in this project?',
      'This is wrong.',
      page
    );

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Edit' }).click();
    await fillQuestionnaireInputField('What number of non-native species will you plant in this project?', '6', page);
    await page.getByRole('button', { name: 'Save' }).click();

    await page.getByRole('button', { name: 'Submit for Approval' }).click();
    await page.getByRole('button', { name: 'Submit', ...exactOptions }).click();
    await validateQuestionnaireOverallStatus('Test Questionnaire for Phase 1', 'In Review', page);

    await navigateToConsoleDeliverables(page);
    await page.getByText(deliverableName).click();
    await approveQuestionnaireDeliverable(page);

    await navigateConsoleToParticipant(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'Completed', false, '', page);
    await navigateToParticipantDeliverables(page);
    await page.getByText(deliverableName).click();
    await expect(
      page.getByText(
        'This deliverable has been approved. If the project resubmits the questionnaire, the status will revert back to “In Review”.'
      )
    ).toBeVisible();
    await validateQuestionnaireOverallStatus('Test Questionnaire for Phase 1', 'Approved', page);
  });

  test('Document Deliverable', async ({ page }) => {
    const deliverableName = 'Phase 1 Document';

    await verifyHomepageDeliverableStatus(deliverableName, 'Incomplete', true, 'Not Submitted', page);

    await page.getByText('Deliverables', exactOptions).click();
    await expect(page.getByRole('link', { name: deliverableName, ...exactOptions })).toBeVisible(); // waits for table to load
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();

    // upload a document with a description
    await uploadDeliverableDocument('photo-data/test/Highlight.png', 'TestDescription', page);

    // the document appears in the list and the deliverable moves to In Review
    await expect(page.getByText('Highlight.png')).toBeVisible();
    await expect(page.getByText('TestDescription', exactOptions)).toBeVisible();
    await expect(page.getByText('In Review')).toBeVisible();

    await navigateHome(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'In Review', false, '', page);

    // console: request an update
    await navigateToConsoleDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await requestUpdateQuestionnaire('The document needs to be updated.', page);
    await expect(page.getByRole('heading', { name: 'Deliverable Update Requested' })).toBeVisible();

    // participant: sees the update request and feedback
    await navigateConsoleToParticipant(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'Update Needed', true, 'Update Needed', page);
    await navigateToParticipantDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await expect(page.getByText('Deliverable Update Needed')).toBeVisible();
    await expect(page.getByText('The document needs to be updated.')).toBeVisible();

    // re-upload a new document, confirming the status reset
    await uploadDeliverableDocument('photo-data/test/Highlight1.png', 'UpdatedDescription', page, true);
    await expect(page.getByText('Highlight1.png')).toBeVisible();
    await expect(page.getByText('UpdatedDescription', exactOptions)).toBeVisible();
    await expect(page.getByText('In Review')).toBeVisible();

    // console: approve the deliverable
    await navigateToConsoleDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await approveQuestionnaireDeliverable(page);

    // participant: sees the approval
    await navigateConsoleToParticipant(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'Completed', false, '', page);
    await navigateToParticipantDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await expect(page.getByText('Deliverable Approved')).toBeVisible();
    await expect(
      page.getByText(
        'This deliverable has been approved. If the project uploads a new document, the status will revert back to “In Review”.'
      )
    ).toBeVisible();
  });

  test('Species Deliverable', async ({ page }) => {
    const deliverableName = 'Phase 1 Species';
    await verifyHomepageDeliverableStatus(deliverableName, 'Incomplete', true, 'Not Submitted', page);
    await page.getByText('Deliverables', exactOptions).click();
    await expect(page.getByRole('link', { name: deliverableName, ...exactOptions })).toBeVisible(); // waits for table to load
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();

    await expect(page.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
    await expect(page.getByText('There are no species added to this Project yet.')).toBeVisible();

    await page.getByRole('button', { name: 'Add Species to Project' }).click();
    await saveSpeciesModal(page);
    await expect(page.locator('.textfield-label-container')).toHaveCount(3);

    await selectSpeciesModalDropdown('Scientific Name', 'Banana', page);
    await selectSpeciesModalDropdown('Native/Non-Native', 'Native', page);
    await fillSpeciesModalRationale('This is my rationale.', page);
    await saveSpeciesModal(page);

    await page.getByRole('button', { name: 'Add Species to Project' }).click();
    await selectSpeciesModalDropdown('Scientific Name', 'Coconut', page);
    await selectSpeciesModalDropdown('Native/Non-Native', 'Non-Native', page);
    await fillSpeciesModalRationale('This one will be deleted real soon.', page);
    await saveSpeciesModal(page);

    await page.getByRole('button', { name: 'Add Species to Project' }).click();
    await selectSpeciesModalDropdown('Scientific Name', 'Kousa Dogwood', page);
    await selectSpeciesModalDropdown('Native/Non-Native', 'Non-Native', page);
    await fillSpeciesModalRationale('This is my other rationale.', page);
    await saveSpeciesModal(page);
    await expect(page.getByRole('button', { name: 'Add to Project' })).toBeHidden();

    await deleteDeliverableSpecies('Coconut', page);

    await expect(page.getByText('1 to 2')).toBeVisible();

    await page.getByRole('button', { name: 'Submit for Approval' }).click();
    await page.getByRole('button', { name: 'Submit', ...exactOptions }).click();
    await expect(page.getByText('Deliverable Submitted')).toBeVisible();

    await expect(page.getByText('In Review')).toBeVisible();
    await validateSpeciesStatus('Banana', 'Not Submitted', page);
    await validateSpeciesStatus('Kousa Dogwood', 'Not Submitted', page);

    await navigateHome(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'In Review', false, '', page);

    await navigateToConsoleDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await approveDeliverableSpecies('Kousa Dogwood', page);
    await requestUpdateDeliverableSpecies('Banana', 'You did something wrong', page);
    await requestUpdateQuestionnaire('Your species are wrong.', page);

    await navigateConsoleToParticipant(page);
    await verifyHomepageDeliverableStatus(deliverableName, 'Update Needed', true, 'Update Needed', page);
    await navigateToParticipantDeliverables(page);
    await page.getByRole('link', { name: deliverableName, ...exactOptions }).click();
    await expect(page.getByText('Banana: You did something wrong')).toBeVisible();
    await validateSpeciesStatus('Banana', 'Update Needed', page);
    await validateSpeciesStatus('Kousa Dogwood', 'Approved', page);
  });
});

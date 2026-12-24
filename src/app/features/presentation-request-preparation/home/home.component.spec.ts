import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, RouterModule } from '@angular/router';
import { HomeComponent } from './home.component';
import { WalletLayoutComponent } from '@app/core/layout/wallet-layout/wallet-layout.component';
import { SharedModule } from '@app/shared/shared.module';
import { AttestationSelection, AttributeSelectionMethod } from '../models/AttestationSelection';
import { TransactionInitializationRequest } from '@app/core/models/TransactionInitializationRequest';
import { AttestationFormat } from '@app/core/models/attestation/AttestationFormat';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    (globalThis as any).DigitalCredential = {};

    await TestBed.configureTestingModule({
      imports: [
        WalletLayoutComponent,
        RouterModule,
        SharedModule,
        HomeComponent
      ],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        provideAnimations()
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    delete (globalThis as any).DigitalCredential;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should handle jar method change and update initializationRequest', () => {
    const mockSelectedAttestations = [{ format: AttestationFormat.MSO_MDOC, attributeSelectionMethod: AttributeSelectionMethod.ALL_ATTRIBUTES }] as AttestationSelection[];
    const mockSelectedAttributes = { mockId: ['mockValue'] };
    const mockSelectedJarMethod = 'post';
    const mockInitializationRequest = {} as TransactionInitializationRequest;
  
    component.selectedAttestations = mockSelectedAttestations;
    component.selectedAttributes = mockSelectedAttributes;
    spyOn(component as any, 'prepareRedirectsInitializationRequest').and.returnValue(mockInitializationRequest);
  
    component.handleRequestModeChange({ index: 0 });
  
    expect(component.requestMode).toBe('redirects');
  });

  it('should include the protocol in the DC API initialization request when org-iso-mdoc is selected', () => {
    const selectedAttestations = [{ format: AttestationFormat.MSO_MDOC, attributeSelectionMethod: AttributeSelectionMethod.ALL_ATTRIBUTES }] as AttestationSelection[];
    const selectedAttributes = {};
    spyOn((component as any).dcqlService, 'getDCQLQuery').and.returnValue({ credentials: [] });

    const request = (component as any).prepareDcApiInitializationRequest(selectedAttestations, selectedAttributes, { protocol: 'org-iso-mdoc' });

    expect(request.protocol).toBe('org-iso-mdoc');
  });

  it('should not include the protocol in the DC API initialization request when openid4vp is selected', () => {
    const selectedAttestations = [{ format: AttestationFormat.MSO_MDOC, attributeSelectionMethod: AttributeSelectionMethod.ALL_ATTRIBUTES }] as AttestationSelection[];
    const selectedAttributes = {};
    spyOn((component as any).dcqlService, 'getDCQLQuery').and.returnValue({ credentials: [] });

    const request = (component as any).prepareDcApiInitializationRequest(selectedAttestations, selectedAttributes, { protocol: 'openid4vp' });

    expect(request.protocol).toBeUndefined();
  });

  it('should disable the ISO protocol when a non mso_mdoc attestation is selected', () => {
    component.selectedAttestations = [{ format: AttestationFormat.SD_JWT_VC, attributeSelectionMethod: AttributeSelectionMethod.ALL_ATTRIBUTES }] as AttestationSelection[];

    expect(component.isIsoProtocolDisabled()).toBe(true);
  });

  it('should keep the ISO protocol enabled when every selected attestation is mso_mdoc', () => {
    component.selectedAttestations = [{ format: AttestationFormat.MSO_MDOC, attributeSelectionMethod: AttributeSelectionMethod.ALL_ATTRIBUTES }] as AttestationSelection[];

    expect(component.isIsoProtocolDisabled()).toBe(false);
  });

  it('should keep the ISO protocol enabled when no attestation is selected yet', () => {
    component.selectedAttestations = null;

    expect(component.isIsoProtocolDisabled()).toBe(false);
  });

});

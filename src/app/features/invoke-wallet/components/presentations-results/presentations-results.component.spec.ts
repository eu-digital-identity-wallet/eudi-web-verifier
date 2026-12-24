import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PresentationsResultsComponent } from './presentations-results.component';
import { MatListModule } from '@angular/material/list';
import { SharedModule } from '@shared/shared.module';
import { WalletResponseProcessorService } from '../../services/wallet-response-processor.service';
import { JWTService } from '@app/core/services/jwt.service';
import { VerifierEndpointService } from '@app/core/services/verifier-endpoint.service';
import { DecodersRegistryService } from '@app/core/services/decoders-registry.service';
import { provideHttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { of } from 'rxjs';
import { AttestationFormat } from '@app/core/models/attestation/AttestationFormat';

@Component({ selector: 'vc-editor', template: '' })
class MockEditorComponent {
  @Input() editable = false;
  @Input() code: unknown;
  @Input() mode = 'json';
}

describe('PresentationsResultsComponent', () => {
  let component: PresentationsResultsComponent;
  let fixture: ComponentFixture<PresentationsResultsComponent>;

  beforeEach(async () => {
    const toastrService = jasmine.createSpyObj<ToastrService>(
      'ToasterService',
      ['error', 'success']
    );
    const decodersSpy = jasmine.createSpyObj('DecodersRegistryService', ['decoderOf']);
    decodersSpy.decoderOf.and.returnValue({
      decode: jasmine.createSpy('decode').and.returnValue(of({ kind: 'single', attestation: 'decoded', format: AttestationFormat.MSO_MDOC })),
      supports: (format: AttestationFormat) => format === AttestationFormat.MSO_MDOC,
    });
    await TestBed.configureTestingModule({
      imports: [MatListModule],
      providers: [
        WalletResponseProcessorService,
        JWTService,
        VerifierEndpointService,
        provideHttpClient(),
        { provide: ToastrService, useValue: toastrService },
        { provide: DecodersRegistryService, useValue: decodersSpy },
      ],
    }).overrideComponent(PresentationsResultsComponent, {
      remove: { imports: [SharedModule] },
      add: { imports: [MockEditorComponent] },
    }).compileComponents();

    fixture = TestBed.createComponent(PresentationsResultsComponent);
    component = fixture.componentInstance;
    component.concludedTransaction = {
      transactionId: 'transactionId',
      presentationQuery: {
        credentials: [
          {
            id: 'query_0',
            format: 'mso_mdoc',
            meta: {
              doctype_value: 'eu.europa.ec.eudi.pid.1',
            },
            claims: [
              {
                path: ['eu.europa.ec.eudi.pid.1', 'family_name'],
                intent_to_retain: false,
              },
              {
                path: ['eu.europa.ec.eudi.pid.1', 'given_name'],
                intent_to_retain: false,
              },
            ],
          },
        ],
      },
      walletResponse: {
        vp_token: {
          query_0: [
            'o2d2ZXJzaW9uYzEuMGlkb2N1bWVudHOBo2dkb2NUeXBld2V1LmV1cm9wYS5lYy5ldWRpLnBpZC4xbGlzc3VlclNpZ25lZKJqbmFtZVNwYWNlc6F3ZXUuZXVyb3BhLmVjLmV1ZGkucGlkLjGC2BhYZ6RmcmFuZG9tWCCOTMd2JLglX7PYopjDNtRUyz-gmcsHyylcaBJ79swKN2hkaWdlc3RJRAdsZWxlbWVudFZhbHVlZ0RpbXRzYXNxZWxlbWVudElkZW50aWZpZXJrZmFtaWx5X25hbWXYGFhnpGZyYW5kb21YIDDuJG224tsw0sp_MOrToWUpZQr29FvvWidC0uNJ__nyaGRpZ2VzdElECGxlbGVtZW50VmFsdWVoR2Vvcmdpb3NxZWxlbWVudElkZW50aWZpZXJqZ2l2ZW5fbmFtZWppc3N1ZXJBdXRohEOhASahGCFZAuYwggLiMIICiaADAgECAhQOuT--SkPBx4bpIc2ygNoXGI0_RzAKBggqhkjOPQQDAjBcMR4wHAYDVQQDDBVQSUQgSXNzdWVyIENBIC0gVVQgMDIxLTArBgNVBAoMJEVVREkgV2FsbGV0IFJlZmVyZW5jZSBJbXBsZW1lbnRhdGlvbjELMAkGA1UEBhMCVVQwHhcNMjUwNDEwMTQ0NDEyWhcNMjYwNzA0MTQ0NDExWjBSMRQwEgYDVQQDDAtQSUQgRFMgLSAwMjEtMCsGA1UECgwkRVVESSBXYWxsZXQgUmVmZXJlbmNlIEltcGxlbWVudGF0aW9uMQswCQYDVQQGEwJVVDBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABO3wrcYBPDl-MjTNo7kYQ4Jpeu5-rQtcahqOQGPRNXlhCrSbCft9m9mtuCyUw-Bjjmx6z3hsRCy7e41vzYn0mzSjggExMIIBLTAfBgNVHSMEGDAWgBRix5RHKL0PohYgp5rCSZRE8QHTxzAfBgNVHREEGDAWghRkZXYuaXNzdWVyLmV1ZGl3LmRldjAWBgNVHSUBAf8EDDAKBggrgQICAAABAjBDBgNVHR8EPDA6MDigNqA0hjJodHRwczovL3ByZXByb2QucGtpLmV1ZGl3LmRldi9jcmwvcGlkX0NBX1VUXzAyLmNybDAdBgNVHQ4EFgQU5nRWfcGLy1a6ryVI1YpZdKQ_fMMwDgYDVR0PAQH_BAQDAgeAMF0GA1UdEgRWMFSGUmh0dHBzOi8vZ2l0aHViLmNvbS9ldS1kaWdpdGFsLWlkZW50aXR5LXdhbGxldC9hcmNoaXRlY3R1cmUtYW5kLXJlZmVyZW5jZS1mcmFtZXdvcmswCgYIKoZIzj0EAwIDRwAwRAIgC0KkICFNvLA9AOIPLhS3eQSaKPETTbk_Mit0t4CEUdgCIGja5Cuf5pLluNAq9X6e6oZC0fl09HTQBNBDlCYNUwUlWQPd2BhZA9inZnN0YXR1c6Jrc3RhdHVzX2xpc3SiY2lkeBkdymN1cml4bmh0dHBzOi8vZGV2Lmlzc3Vlci5ldWRpdy5kZXYvdG9rZW5fc3RhdHVzX2xpc3QvRkMvZXUuZXVyb3BhLmVjLmV1ZGkucGlkLjEvYzhiNDYxMmEtN2VhMy00YTdiLWI0NjktODQxZTQzN2IxMTI4b2lkZW50aWZpZXJfbGlzdKJiaWRkNzYyNmN1cml4bGh0dHBzOi8vZGV2Lmlzc3Vlci5ldWRpdy5kZXYvaWRlbnRpdGllcl9saXN0L0ZDL2V1LmV1cm9wYS5lYy5ldWRpLnBpZC4xL2M4YjQ2MTJhLTdlYTMtNGE3Yi1iNDY5LTg0MWU0MzdiMTEyOGdkb2NUeXBld2V1LmV1cm9wYS5lYy5ldWRpLnBpZC4xZ3ZlcnNpb25jMS4wbHZhbGlkaXR5SW5mb6Nmc2lnbmVkwHQyMDI1LTA3LTA5VDEyOjA3OjEzWml2YWxpZEZyb23AdDIwMjUtMDctMDlUMTI6MDc6MTNa',
          ],
        },
      },
      nonce: 'nonce',
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not expose a wallet error when the wallet response has no error', () => {
    expect(component.walletError).toBeNull();
  });

  it('should display the wallet error instead of documents when the wallet response contains an error', () => {
    component.concludedTransaction = {
      transactionId: 'transactionId',
      presentationQuery: { credentials: [] },
      walletResponse: {
        error: 'user_cancelled',
        error_description: 'The user cancelled',
      },
      nonce: 'nonce',
    };
    fixture.detectChanges();

    const el: HTMLElement = fixture.nativeElement;
    expect(component.walletError).toEqual({
      error: 'user_cancelled',
      error_description: 'The user cancelled',
    });
    expect(el.querySelector('.wallet-error')).toBeTruthy();
    expect(el.textContent).toContain('user_cancelled');
    expect(el.textContent).toContain('The user cancelled');
    expect(el.textContent).not.toContain('The wallet did not share any documents.');
  });
});

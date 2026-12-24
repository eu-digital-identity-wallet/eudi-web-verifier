import { ChangeDetectorRef, Component, Injector, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import jwtDecode from 'jwt-decode';
import { VerifierEndpointService } from '@core/services/verifier-endpoint.service';
import { LocalStorageService } from '@core/services/local-storage.service';
import { WalletLayoutComponent } from '@core/layout/wallet-layout/wallet-layout.component';
import { ActiveTransaction } from '@core/models/ActiveTransaction';
import { InitializedTransaction, OpenId4VPDcApiTransaction, isIsoMdocDcApiTransaction } from '@core/models/InitializedTransaction';
import { DCApiTransactionInitializationRequest } from '@core/models/TransactionInitializationRequest';
import * as constants from '@core/constants/general';
import { timeout } from 'rxjs/operators';

const DC_API_RETRIEVE_TIMEOUT_MS = 30000;

type DcApiRequestClaims = Pick<DCApiTransactionInitializationRequest, 'nonce' | 'dcql_query' | 'origin'>;

/**
 * URL-only entry point that initializes the DC API flow for a transaction id
 * received from the URL. It retrieves the (already initialized) DC API
 * request from the backend, decodes the sd-jwt to recover the fields the
 * existing DC API flow relies on, and stores the result as the active
 * transaction. The user starts the existing invoke-wallet flow explicitly.
 */
@Component({
	selector: 'vc-dc-api-redirect',
	standalone: true,
	imports: [
		CommonModule,
		MatButtonModule,
		MatCardModule,
		MatIconModule,
		MatProgressBarModule,
		WalletLayoutComponent,
	],
	templateUrl: './dc-api-redirect.component.html',
	styleUrls: ['./dc-api-redirect.component.scss'],
	providers: [VerifierEndpointService],
})
export class DcApiRedirectComponent implements OnInit {
	private readonly localStorageService!: LocalStorageService;
  isReady = false;
  isInvalidTransaction = false;
  isTimedOut = false;
  isUnsupportedProtocol = false;

	constructor (
		private readonly route: ActivatedRoute,
		private readonly router: Router,
		private readonly verifierEndpointService: VerifierEndpointService,
		private readonly injector: Injector,
		private readonly changeDetectorRef: ChangeDetectorRef,
	) {
		this.localStorageService = this.injector.get(LocalStorageService);
	}

	ngOnInit (): void {
		const { transactionId } = this.route.snapshot.params;

		if (!transactionId) {
			this.isInvalidTransaction = true;
			return;
		}

		this.verifierEndpointService
			.getDcApiRetrieve(transactionId)
			.pipe(timeout(DC_API_RETRIEVE_TIMEOUT_MS))
			.subscribe({
        next: (dcApiTransaction: InitializedTransaction) => {
          if (isIsoMdocDcApiTransaction(dcApiTransaction)) {
            // TODO: support ISO 18013-5 mdoc DC API transactions in this entry point.
            // Blocked server-side: RetrieveDcApiPresentationRequest requires
            // PresentationType.OpenId4VP.OverDCApi, so an ISO transaction cannot be
            // retrieved, and the ISO init payload carries document_requests (no DCQL)
            // so the nonce + dcql_query + origin needed by the results page cannot be
            // reconstructed here.
            this.isUnsupportedProtocol = true;
            this.changeDetectorRef.detectChanges();
            return;
          }

          this.isReady = true;
          this.isInvalidTransaction = false;
          this.isTimedOut = false;
          this.changeDetectorRef.detectChanges();

          try {
            this.storeActiveTransaction(dcApiTransaction as OpenId4VPDcApiTransaction);
          } catch (err) {
						console.error(err);
						this.isReady = false;
						this.isInvalidTransaction = true;
						this.changeDetectorRef.detectChanges();
					}
				},
				error: (err) => {
					console.error(err);
					this.isTimedOut = err?.name === 'TimeoutError';
					this.isInvalidTransaction = !this.isTimedOut;
					this.changeDetectorRef.detectChanges();
				},
			});
	}

	navigateToInvokeWallet (): void {
		this.router.navigate(['invoke-wallet']);
	}

	private storeActiveTransaction (dcApiTransaction: OpenId4VPDcApiTransaction): void {
		const claims = jwtDecode(dcApiTransaction.request) as DcApiRequestClaims;

		const activeTransaction: ActiveTransaction = {
			initialized_transaction: { ...dcApiTransaction, protocol: 'openid4vp-v1-signed' },
			initialization_request: {
				nonce: claims.nonce,
				dcql_query: claims.dcql_query,
				origin: claims.origin ?? window.location.origin,
			},
		};

		this.localStorageService.set(
			constants.ACTIVE_TRANSACTION,
			JSON.stringify(activeTransaction),
		);
	}
}

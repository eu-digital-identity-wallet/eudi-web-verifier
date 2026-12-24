import {CommonModule} from '@angular/common';
import {Component, inject, Input, OnInit} from '@angular/core';
import {MatListModule} from '@angular/material/list';
import {SharedModule} from "@shared/shared.module";
import {MatExpansionModule} from "@angular/material/expansion";
import {ConcludedTransaction} from "@core/models/ConcludedTransaction";
import {ViewAttestationComponent} from "@features/invoke-wallet/components/view-attestation/view-attestation.component";
import {Errored, PresentedAttestation, Single} from "@core/models/presentation/PresentedAttestation";
import {WalletResponseProcessorService} from "@features/invoke-wallet/services/wallet-response-processor.service";
import {MatCardModule} from "@angular/material/card";
import {MatButtonModule} from "@angular/material/button";
import {MatIconModule} from "@angular/material/icon";
import {MatDialog, MatDialogModule} from "@angular/material/dialog";
import {OpenLogsComponent} from "@shared/elements/open-logs/open-logs.component";
import {Observable} from "rxjs";
import {PresentationQuery} from '@app/core/models/TransactionInitializationRequest';

@Component({
    selector: 'vc-presentations-results',
    imports: [
        CommonModule,
        MatListModule,
        SharedModule,
        MatExpansionModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatDialogModule
    ],
    providers: [WalletResponseProcessorService],
    templateUrl: './presentations-results.component.html',
    styleUrls: ['./presentations-results.component.scss']
})
export class PresentationsResultsComponent implements OnInit {
  constructor(
    private readonly responseProcessor: WalletResponseProcessorService
  ) {
  }

  @Input() concludedTransaction!: ConcludedTransaction;
  presentationQuery!: PresentationQuery;
  attestationsPerQuery: {[queryId: string]: Observable<(Single | Errored)[]>} = {}

  readonly dialog: MatDialog = inject(MatDialog);

  get walletError(): { error: string; error_description?: string } | null {
    const walletResponse = this.concludedTransaction?.walletResponse;
    if (walletResponse && 'error' in walletResponse) {
      return {
        error: walletResponse.error,
        error_description: walletResponse.error_description,
      };
    }
    return null;
  }

  ngOnInit(): void {
    this.presentationQuery = this.concludedTransaction.presentationQuery;
    this.attestationsPerQuery = this.responseProcessor.mapVpTokenToAttestations(this.concludedTransaction);
  }

  isErrored(it: Single | Errored): it is Errored {
    return it.kind === 'error' as const
  }

  viewContents(attestation: Single) {
    this.dialog.open(ViewAttestationComponent, {
      data: {
        attestation: attestation
      },
      height: '70%',
      width: '80%',
    });
  }

  openLogs() {
    this.dialog.open(OpenLogsComponent, {
      data: {
        transactionId: this.concludedTransaction.transactionId,
        label: 'Show Logs',
        isInspectLogs: false
      },
    });
  }
}
